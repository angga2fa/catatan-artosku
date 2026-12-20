import { GoogleGenAI } from '@google/genai';

interface ClientCategoryHint {
  id: string;
  name: string;
  type: 'income' | 'expense';
}

interface ParsedReceiptOutput {
  isReceipt: boolean;
  reason: string;
  merchantName: string;
  transactionType: 'expense' | 'income';
  totalAmount: number;
  date: string;
  time: string;
  suggestedCategoryId: string;
  items: string[];
  note: string;
  confidence: 'high' | 'medium' | 'low';
}

const ALLOWED_RECEIPT_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
]);

const RECEIPT_RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    isReceipt: { type: 'boolean' },
    reason: { type: 'string' },
    merchantName: { type: 'string' },
    transactionType: { type: 'string', enum: ['expense', 'income'] },
    totalAmount: { type: 'integer' },
    date: { type: 'string' },
    time: { type: 'string' },
    suggestedCategoryId: { type: 'string' },
    items: {
      type: 'array',
      items: { type: 'string' },
    },
    note: { type: 'string' },
    confidence: { type: 'string', enum: ['high', 'medium', 'low'] },
  },
  required: [
    'isReceipt',
    'reason',
    'merchantName',
    'transactionType',
    'totalAmount',
    'date',
    'time',
    'suggestedCategoryId',
    'items',
    'note',
    'confidence',
  ],
} as const;

function sanitizeIsoDate(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return '';
  const parsed = new Date(`${trimmed}T00:00:00`);
  return Number.isNaN(parsed.getTime()) ? '' : trimmed;
}

function sanitizeTimeHHMM(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!/^\d{2}:\d{2}$/.test(trimmed)) return '';
  const [hh, mm] = trimmed.split(':').map(Number);
  if (hh < 0 || hh > 23 || mm < 0 || mm > 59) return '';
  return trimmed;
}

function sanitizeCategoryHints(raw: unknown): ClientCategoryHint[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(
      (c): c is ClientCategoryHint =>
        Boolean(c) &&
        typeof (c as ClientCategoryHint).id === 'string' &&
        typeof (c as ClientCategoryHint).name === 'string' &&
        ((c as ClientCategoryHint).type === 'expense' ||
          (c as ClientCategoryHint).type === 'income')
    )
    .slice(0, 60);
}

function buildReceiptPrompt(categoryHints: ClientCategoryHint[]): string {
  const categoryListText =
    categoryHints.length > 0
      ? categoryHints
          .map((c) => `${c.id}|${c.name}|${c.type === 'income' ? 'in' : 'out'}`)
          .join('; ')
      : 'cat-makan|Makan & Minum|out; cat-belanja|Belanja|out; cat-lainnya-out|Lainnya|out';

  return [
    'Ekstrak data struk/nota/bukti transfer Indonesia ini ke JSON.',
    'Jika bukan bukti transaksi, isi isReceipt=false dan reason singkat.',
    'Jika valid: merchantName (maks 50 huruf); transactionType ("expense" kecuali jelas uang masuk/refund -> "income"); totalAmount (integer Rupiah TOTAL AKHIR yang dibayar, abaikan Tunai/Cash & Kembalian serta titik/koma ribuan); date (YYYY-MM-DD atau ""); time (HH:mm 24j atau ""); suggestedCategoryId (pilih 1 ID dari: ' +
      categoryListText +
      '); items (daftar item yang dibeli, maksimal 8 item ringkas tanpa harga); note (ringkasan singkat); confidence ("high"|"medium"|"low").',
  ].join('\n');
}

function buildReceiptHistoryNote(
  merchantName: string,
  items: string[],
  fallbackNote = '',
  maxLength = 200
): string {
  const cleanMerchant = merchantName.trim();
  const cleanItems = items
    .map((item) => item.trim().replace(/\s+/g, ' '))
    .filter(Boolean);

  let combined = '';
  if (cleanItems.length > 0) {
    const itemsText = cleanItems.join(', ');
    combined = cleanMerchant ? `${cleanMerchant} — ${itemsText}` : itemsText;
  } else {
    combined = fallbackNote.trim() || cleanMerchant || 'Pembelian';
  }

  if (combined.length <= maxLength) {
    return combined;
  }

  return `${combined.slice(0, Math.max(0, maxLength - 1)).trimEnd()}…`;
}

function normalizeParsedReceipt(
  rawText: string,
  categoryHints: ClientCategoryHint[]
):
  | { ok: true; data: Omit<ParsedReceiptOutput, 'reason'> }
  | { ok: false; status: number; error: string } {
  let parsed: Partial<ParsedReceiptOutput>;
  try {
    parsed = JSON.parse(rawText) as Partial<ParsedReceiptOutput>;
  } catch {
    return {
      ok: false,
      status: 502,
      error: 'Hasil pembacaan struk tidak dapat diproses. Coba pindai ulang.',
    };
  }

  if (!parsed.isReceipt) {
    return {
      ok: false,
      status: 422,
      error:
        typeof parsed.reason === 'string' && parsed.reason.trim()
          ? parsed.reason.trim()
          : 'Gambar tidak terdeteksi sebagai struk atau bukti pembelian. Coba foto ulang lebih jelas.',
    };
  }

  const totalAmount =
    typeof parsed.totalAmount === 'number' && Number.isFinite(parsed.totalAmount)
      ? Math.max(0, Math.round(parsed.totalAmount))
      : 0;

  if (totalAmount <= 0) {
    return {
      ok: false,
      status: 422,
      error:
        'Total nominal pada struk tidak terbaca dengan jelas. Pastikan bagian total terlihat terang dan fokus.',
    };
  }

  const validCategoryIds = new Set(categoryHints.map((c) => c.id));
  const suggestedCategoryId =
    typeof parsed.suggestedCategoryId === 'string' &&
    validCategoryIds.has(parsed.suggestedCategoryId)
      ? parsed.suggestedCategoryId
      : '';

  const transactionType: 'expense' | 'income' =
    parsed.transactionType === 'income' ? 'income' : 'expense';

  const items = Array.isArray(parsed.items)
    ? parsed.items
        .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
        .map((item) => item.trim().slice(0, 60))
        .slice(0, 8)
    : [];

  const merchantName =
    typeof parsed.merchantName === 'string' && parsed.merchantName.trim()
      ? parsed.merchantName.trim().slice(0, 60)
      : 'Pembelian';

  const fallbackNote = typeof parsed.note === 'string' ? parsed.note.trim() : '';
  const note = buildReceiptHistoryNote(merchantName, items, fallbackNote, 200);

  const confidence: 'high' | 'medium' | 'low' =
    parsed.confidence === 'high' ||
    parsed.confidence === 'medium' ||
    parsed.confidence === 'low'
      ? parsed.confidence
      : 'medium';

  return {
    ok: true,
    data: {
      isReceipt: true,
      merchantName,
      transactionType,
      totalAmount,
      date: sanitizeIsoDate(parsed.date),
      time: sanitizeTimeHHMM(parsed.time),
      suggestedCategoryId,
      items,
      note,
      confidence,
    },
  };
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

export async function OPTIONS(): Promise<Response> {
  return new Response(null, {
    status: 204,
    headers: {
      Allow: 'POST, OPTIONS',
    },
  });
}

export async function POST(request: Request): Promise<Response> {
  try {
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      return jsonResponse(
        {
          error:
            'Fitur scan struk membutuhkan GEMINI_API_KEY di Vercel (Settings > Environment Variables).',
        },
        503
      );
    }

    const contentLength = Number(request.headers.get('content-length') || '0');
    if (Number.isFinite(contentLength) && contentLength > 4_400_000) {
      return jsonResponse(
        { error: 'Ukuran foto terlalu besar untuk diproses. Pilih foto yang lebih kecil.' },
        413
      );
    }

    let body: {
      imageBase64?: unknown;
      mimeType?: unknown;
      categories?: unknown;
    };
    try {
      body = (await request.json()) as {
        imageBase64?: unknown;
        mimeType?: unknown;
        categories?: unknown;
      };
    } catch {
      return jsonResponse({ error: 'Format permintaan tidak valid.' }, 400);
    }

    const rawBase64 = typeof body.imageBase64 === 'string' ? body.imageBase64.trim() : '';
    const rawMime =
      typeof body.mimeType === 'string' ? body.mimeType.trim().toLowerCase() : 'image/jpeg';
    const normalizedMime = rawMime === 'image/jpg' ? 'image/jpeg' : rawMime;

    if (!rawBase64 || rawBase64.length < 32) {
      return jsonResponse({ error: 'Gambar struk tidak ditemukan atau rusak.' }, 400);
    }

    if (!ALLOWED_RECEIPT_MIME_TYPES.has(normalizedMime)) {
      return jsonResponse({ error: 'Format gambar harus JPG, PNG, atau WEBP.' }, 400);
    }

    const cleanBase64 = rawBase64.replace(/^data:image\/[a-zA-Z0-9+.-]+;base64,/, '');
    if (cleanBase64.length > 4_200_000) {
      return jsonResponse(
        { error: 'Ukuran foto terlalu besar untuk diproses. Pilih foto yang lebih kecil.' },
        413
      );
    }

    const categoryHints = sanitizeCategoryHints(body.categories);
    const prompt = buildReceiptPrompt(categoryHints);

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: { timeout: 35_000 },
    });

    const interaction = await ai.interactions.create({
      model: 'gemini-3.5-flash-lite',
      store: false,
      generation_config: {
        thinking_level: 'minimal',
      },
      input: [
        {
          type: 'image',
          mime_type: normalizedMime,
          data: cleanBase64,
        },
        {
          type: 'text',
          text: prompt,
        },
      ],
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: RECEIPT_RESPONSE_SCHEMA,
      },
    });

    const rawText = interaction.output_text?.trim();
    if (!rawText) {
      return jsonResponse(
        { error: 'Layanan pemindai tidak mengembalikan hasil pembacaan.' },
        502
      );
    }

    const normalized = normalizeParsedReceipt(rawText, categoryHints);
    if (!normalized.ok) {
      return jsonResponse({ error: normalized.error }, normalized.status);
    }

    return jsonResponse(normalized.data, 200);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429')) {
      return jsonResponse(
        { error: 'Batas permintaan pemindaian sementara penuh. Tunggu sebentar lalu coba lagi.' },
        429
      );
    }
    if (msg.includes('API_KEY_INVALID') || msg.includes('PERMISSION_DENIED') || msg.includes('401') || msg.includes('403')) {
      return jsonResponse(
        { error: 'API key Gemini tidak valid atau belum aktif. Periksa Environment Variables.' },
        502
      );
    }
    if (msg.includes('AbortError') || msg.toLowerCase().includes('timeout')) {
      return jsonResponse(
        { error: 'Proses pemindaian terlalu lama. Pastikan koneksi lancar lalu coba lagi.' },
        504
      );
    }
    return jsonResponse(
      { error: 'Gagal membaca struk pembelian. Pastikan foto jelas dan coba beberapa saat lagi.' },
      500
    );
  }
}
