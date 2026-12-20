import type { ReactNode } from 'react';

function wrapTile(bg: string, children: ReactNode, className: string, border = false) {
  return (
    <svg viewBox="0 0 32 32" className={`${className} shrink-0`} fill="none" aria-hidden="true">
      <rect
        x="1"
        y="1"
        width="30"
        height="30"
        rx="7.5"
        fill={bg}
        stroke={border ? '#E5E7EB' : undefined}
        strokeWidth={border ? '1.2' : undefined}
      />
      {children}
    </svg>
  );
}

export function renderAuthenticBrandMark(icon: string, className: string): ReactNode | null {
  switch (icon) {
    // ==========================================
    // BANK & E-WALLET INDONESIA / GLOBAL (31)
    // ==========================================
    case 'logo-bca':
      // BCA deep royal blue + iconic twin winged flower + crisp BCA
      return wrapTile(
        '#005DAA',
        <>
          <path
            d="M11.2 13.5c-2.6-1.8-3.3-5.2-1.2-6.6 1.8-1.2 4.3.7 5.6 3.5-1.4-2.1-.2-4.6 1.9-4.6 2.1 0 3.3 2.5 1.9 4.6 1.3-2.8 3.8-4.7 5.6-3.5 2.1 1.4 1.4 4.8-1.2 6.6-1.8-1.1-4.1-1.3-6.3-.3-2.2-1-4.5-.8-6.3.3Z"
            fill="#FFFFFF"
          />
          <circle cx="16" cy="12.2" r="1.6" fill="#005DAA" />
          <text
            x="16"
            y="24.5"
            textAnchor="middle"
            fill="#FFFFFF"
            fontSize="9"
            fontWeight="900"
            fontFamily="ui-sans-serif, system-ui, sans-serif"
            letterSpacing="0.4"
          >
            BCA
          </text>
        </>,
        className
      );

    case 'logo-mandiri':
      // Bank Mandiri navy blue + iconic golden sweeping ribbon
      return wrapTile(
        '#003D79',
        <>
          <path
            d="M4.5 15.8c4.2-4.5 8.5-4.8 12.2-1.6 3 2.5 5.8 2.4 10.8-1.4-4 5.2-7.8 5.8-11.5 2.7-3.4-2.8-6.5-2.6-11.5.3Z"
            fill="#FDB913"
          />
          <path
            d="M6.2 11.4c3.6-3.4 7.1-3.5 10.2-1 2.5 2 4.9 1.9 8.9-.9-3.2 3.8-6.5 4.1-9.6 1.6-2.9-2.2-5.7-2-9.5.3Z"
            fill="#FDB913"
            opacity="0.88"
          />
          <text
            x="16"
            y="25.2"
            textAnchor="middle"
            fill="#FFFFFF"
            fontSize="6.4"
            fontWeight="800"
            fontFamily="ui-sans-serif, system-ui, sans-serif"
            letterSpacing="0.2"
          >
            mandiri
          </text>
        </>,
        className
      );

    case 'logo-bri':
      // BRI signature blue + crisp white diamond-frame + BRI
      return wrapTile(
        '#00529C',
        <>
          <rect x="4.5" y="6.5" width="23" height="19" rx="4" fill="#FFFFFF" />
          <rect x="6.5" y="8.5" width="19" height="15" rx="2.5" fill="#00529C" />
          <text
            x="16"
            y="19.3"
            textAnchor="middle"
            fill="#FFFFFF"
            fontSize="9.4"
            fontWeight="900"
            fontFamily="ui-sans-serif, system-ui, sans-serif"
            letterSpacing="0.3"
          >
            BRI
          </text>
        </>,
        className
      );

    case 'logo-bni':
      // BNI teal + iconic angled orange accent bar + 46/BNI
      return wrapTile(
        '#FFFFFF',
        <>
          <path d="M5 18.5 10.5 7.5h15.2l-5.5 11H5Z" fill="#F15A23" />
          <text
            x="15.4"
            y="15.8"
            textAnchor="middle"
            fill="#FFFFFF"
            fontSize="7.8"
            fontWeight="900"
            fontFamily="ui-sans-serif, system-ui, sans-serif"
          >
            46
          </text>
          <text
            x="16"
            y="26.5"
            textAnchor="middle"
            fill="#005E6A"
            fontSize="8.8"
            fontWeight="900"
            fontFamily="ui-sans-serif, system-ui, sans-serif"
            letterSpacing="0.5"
          >
            BNI
          </text>
        </>,
        className,
        true
      );

    case 'logo-bsi':
      // BSI emerald teal + 5-point gold star at top right
      return wrapTile(
        '#00A39D',
        <>
          <polygon
            points="24.2,4.8 25.1,7.3 27.7,7.3 25.6,8.8 26.4,11.3 24.2,9.8 22,11.3 22.8,8.8 20.7,7.3 23.3,7.3"
            fill="#FBB03B"
          />
          <text
            x="14.5"
            y="22.5"
            textAnchor="middle"
            fill="#FFFFFF"
            fontSize="10.2"
            fontWeight="900"
            fontFamily="ui-sans-serif, system-ui, sans-serif"
            letterSpacing="0.3"
          >
            BSI
          </text>
        </>,
        className
      );

    case 'logo-cimb':
      // CIMB Niaga crimson red + iconic white octopus chevron emblem
      return wrapTile(
        '#EC1D24',
        <>
          <path d="M5 10.5h9l4 5.5-4 5.5H5l4-5.5-4-5.5Z" fill="#FFFFFF" />
          <path d="M14.5 10.5h9.5l3.8 5.5-3.8 5.5h-9.5l3.8-5.5-3.8-5.5Z" fill="#790008" />
          <path d="M16.2 12.2h6.8l2.5 3.8-2.5 3.8h-6.8l2.5-3.8-2.5-3.8Z" fill="#FFFFFF" opacity="0.25" />
        </>,
        className
      );

    case 'logo-permata':
      // PermataBank navy & lime-green interlocking diamond ribbon
      return wrapTile(
        '#FFFFFF',
        <>
          <path d="M16 5 25.5 14.5 19 21 16 18l3.5-3.5L16 11l-3.5 3.5L9.5 11.5 16 5Z" fill="#003366" />
          <path d="M16 27 6.5 17.5 13 11l3 3-3.5 3.5L16 21l3.5-3.5 3 3L16 27Z" fill="#5CB85C" />
        </>,
        className,
        true
      );

    case 'logo-danamon':
      // Danamon warm yellow-orange sun arch + dark navy wordmark
      return wrapTile(
        '#FFFFFF',
        <>
          <path d="M5.5 17.5a10.5 10.5 0 0 1 21 0H5.5Z" fill="#FDB913" />
          <path d="M8.8 17.5a7.2 7.2 0 0 1 14.4 0H8.8Z" fill="#F37021" />
          <rect x="4" y="18.2" width="24" height="3.2" rx="1.6" fill="#003366" />
          <text
            x="16"
            y="26.5"
            textAnchor="middle"
            fill="#003366"
            fontSize="5.4"
            fontWeight="900"
            fontFamily="ui-sans-serif, system-ui, sans-serif"
          >
            Danamon
          </text>
        </>,
        className,
        true
      );

    case 'logo-btn':
      // BTN royal blue + golden-yellow & red hexagon roof mark
      return wrapTile(
        '#004B8D',
        <>
          <polygon points="16,4.5 25.5,10.5 25.5,20.5 16,25 6.5,20.5 6.5,10.5" fill="#FDB913" />
          <polygon points="16,7.2 22.8,11.4 22.8,18.8 16,22.2 9.2,18.8 9.2,11.4" fill="#004B8D" />
          <path d="M10.5 13 16 9.5 21.5 13" stroke="#E31E24" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          <text
            x="16"
            y="20.4"
            textAnchor="middle"
            fill="#FFFFFF"
            fontSize="6.4"
            fontWeight="900"
            fontFamily="ui-sans-serif, system-ui, sans-serif"
          >
            BTN
          </text>
        </>,
        className
      );

    case 'logo-ocbc':
      // OCBC iconic red disc with stylized white boat & wave crest
      return wrapTile(
        '#FFFFFF',
        <>
          <circle cx="16" cy="16" r="12" fill="#ED1C24" />
          <path d="M9.5 17.5h13l-2.2 3.2h-8.6l-2.2-3.2Z" fill="#FFFFFF" />
          <path d="M16 8.5v7.5M16 9l5.5 6.2H16M16 10.2l-4.5 5H16" stroke="#FFFFFF" strokeWidth="1.7" strokeLinejoin="round" />
        </>,
        className,
        true
      );

    case 'logo-seabank':
      // SeaBank coral orange + white swirling S-wave emblem
      return wrapTile(
        '#F05A22',
        <>
          <circle cx="16" cy="16" r="10.2" stroke="#FFFFFF" strokeWidth="2.4" />
          <path
            d="M20.2 12c-1-1-2.5-1.5-4.3-1.5-2.6 0-4.3 1.2-4.3 3 0 1.9 1.7 2.6 4.4 3.1 2.7.5 4.3 1.2 4.3 3.2 0 1.9-1.9 3.1-4.7 3.1-2 0-3.8-.7-4.8-1.9"
            stroke="#FFFFFF"
            strokeWidth="2.6"
            strokeLinecap="round"
          />
        </>,
        className
      );

    case 'logo-jago':
      // Bank Jago signature golden yellow + bold black curved J smile
      return wrapTile(
        '#FFBD00',
        <>
          <path
            d="M20.5 8.5v9.8a5 5 0 0 1-9.6 1.8"
            stroke="#18181B"
            strokeWidth="4.2"
            strokeLinecap="round"
          />
          <circle cx="20.5" cy="8.5" r="2.1" fill="#18181B" />
        </>,
        className
      );

    case 'logo-jenius':
      // Jenius bright cyan-orange gradient style + crisp white lowercase j + dot
      return wrapTile(
        '#00AEEF',
        <>
          <circle cx="21" cy="9.5" r="3" fill="#FF6B00" opacity="0.92" />
          <circle cx="16" cy="9" r="2.2" fill="#FFFFFF" />
          <path
            d="M16 13.5v7.2c0 2.5-1.5 3.9-4 3.9-.9 0-1.6-.2-2.2-.5"
            stroke="#FFFFFF"
            strokeWidth="3.2"
            strokeLinecap="round"
          />
        </>,
        className
      );

    case 'logo-neobank':
      // Neobank BNC canary yellow + bold black NEO emblem
      return wrapTile(
        '#FFE600',
        <>
          <path
            d="M8.5 20.5v-9l6.5 9v-9"
            stroke="#111827"
            strokeWidth="2.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="21.5" cy="16" r="4.2" stroke="#111827" strokeWidth="2.6" />
        </>,
        className
      );

    case 'logo-superbank':
      // Superbank electric lime-green + bold dark S lightning
      return wrapTile(
        '#B8F500',
        <>
          <path
            d="M20.5 9.8c-1.1-1-2.7-1.5-4.6-1.5-3 0-4.9 1.4-4.9 3.6 0 2.2 1.9 3 5 3.6 3.1.6 4.9 1.4 4.9 3.8 0 2.3-2.2 3.7-5.4 3.7-2.2 0-4.1-.7-5.2-1.8"
            stroke="#064E3B"
            strokeWidth="3.4"
            strokeLinecap="round"
          />
        </>,
        className
      );

    case 'logo-krom':
      // Krom Bank deep indigo + vibrant neon-lime geometric K prism
      return wrapTile(
        '#1E1B4B',
        <>
          <rect x="8" y="7" width="4.2" height="18" rx="1.5" fill="#BEF264" />
          <path d="M22.5 7 12.8 16l9.7 9" stroke="#BEF264" strokeWidth="4.2" strokeLinecap="round" strokeLinejoin="round" />
        </>,
        className
      );

    case 'logo-linebank':
      // LINE Bank fresh green + white LINE chat bubble
      return wrapTile(
        '#06C755',
        <>
          <path
            d="M25.5 14.8c0-4.5-4.3-8.1-9.5-8.1s-9.5 3.6-9.5 8.1c0 4 3.4 7.3 8 8 .3.1.7.2.8.5.1.3.1.8 0 1.1l-.2 1c-.1.4-.3 1.4 1.2.8 1.5-.7 8.1-4.8 9.2-8.4v-3Z"
            fill="#FFFFFF"
          />
          <text
            x="16"
            y="17"
            textAnchor="middle"
            fill="#06C755"
            fontSize="6.5"
            fontWeight="900"
            fontFamily="ui-sans-serif, system-ui, sans-serif"
          >
            LINE
          </text>
        </>,
        className
      );

    case 'logo-allo':
      // Allo Bank vibrant magenta-purple gradient style + white allo
      return wrapTile(
        '#D9007B',
        <>
          <circle cx="23" cy="9" r="6" fill="#662D91" opacity="0.45" />
          <text
            x="16"
            y="19.5"
            textAnchor="middle"
            fill="#FFFFFF"
            fontSize="10.2"
            fontWeight="900"
            fontFamily="ui-sans-serif, system-ui, sans-serif"
            letterSpacing="-0.4"
          >
            allo
          </text>
        </>,
        className
      );

    case 'logo-gopay':
      // GoPay signature bright cyan-blue wallet coin circle with center dot
      return wrapTile(
        '#00AED6',
        <>
          <circle cx="16" cy="16" r="10.5" fill="#FFFFFF" />
          <circle cx="16" cy="16" r="6.8" fill="#00AED6" />
          <circle cx="16" cy="16" r="3" fill="#FFFFFF" />
          <rect x="20.5" y="13.8" width="5" height="4.4" rx="1.6" fill="#00880F" />
        </>,
        className
      );

    case 'logo-ovo':
      // OVO signature royal purple + bold crisp white O ring
      return wrapTile(
        '#4C3494',
        <>
          <circle cx="16" cy="16" r="8.2" stroke="#FFFFFF" strokeWidth="4.2" />
        </>,
        className
      );

    case 'logo-dana':
      // DANA signature sky-blue + white double curved banknote/ribbon mark
      return wrapTile(
        '#118EEA',
        <>
          <rect x="5" y="9" width="22" height="14" rx="7" fill="#FFFFFF" />
          <path
            d="M7.8 16c2.6-2.4 5.2-2.4 8.2 0 3 2.4 5.6 2.4 8.2 0"
            stroke="#118EEA"
            strokeWidth="3.2"
            strokeLinecap="round"
          />
        </>,
        className
      );

    case 'logo-shopeepay':
      // ShopeePay orange wallet pouch + white S
      return wrapTile(
        '#EE4D2D',
        <>
          <path d="M7.5 11.5h17l-1.3 13a2.2 2.2 0 0 1-2.2 2H11a2.2 2.2 0 0 1-2.2-2l-1.3-13Z" fill="#FFFFFF" />
          <path d="M12 11.5V9.8a4 4 0 0 1 8 0v1.7" stroke="#FFFFFF" strokeWidth="2.3" strokeLinecap="round" />
          <path
            d="M18.6 15.8c-.6-.6-1.5-1-2.6-1-1.6 0-2.6.8-2.6 1.9 0 1.2 1 1.7 2.6 2 1.6.3 2.6.8 2.6 2 0 1.2-1.1 2-2.8 2-1.2 0-2.2-.4-2.9-1.1"
            stroke="#EE4D2D"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
        </>,
        className
      );

    case 'logo-linkaja':
      // LinkAja vivid red + white Link! script emblem
      return wrapTile(
        '#E31E24',
        <>
          <text
            x="16"
            y="15.2"
            textAnchor="middle"
            fill="#FFFFFF"
            fontSize="8.2"
            fontWeight="900"
            fontFamily="ui-sans-serif, system-ui, sans-serif"
          >
            Link
          </text>
          <text
            x="16"
            y="24"
            textAnchor="middle"
            fill="#FFFFFF"
            fontSize="8.2"
            fontWeight="900"
            fontFamily="ui-sans-serif, system-ui, sans-serif"
          >
            Aja!
          </text>
        </>,
        className
      );

    case 'logo-isaku':
      // i.saku Indomaret blue + yellow coin pocket
      return wrapTile(
        '#0066B3',
        <>
          <circle cx="16" cy="9.2" r="2.2" fill="#FFD100" />
          <text
            x="16"
            y="22.8"
            textAnchor="middle"
            fill="#FFFFFF"
            fontSize="8.4"
            fontWeight="900"
            fontFamily="ui-sans-serif, system-ui, sans-serif"
          >
            i.saku
          </text>
        </>,
        className
      );

    case 'logo-astrapay':
      // AstraPay deep blue + geometric sky-blue/white A star-chevron
      return wrapTile(
        '#005BAC',
        <>
          <path d="M16 5.5 7 25h4.5l4.5-10.2L20.5 25H25L16 5.5Z" fill="#FFFFFF" />
          <path d="M12.2 19.5h7.6l-3.8-4.5-3.8 4.5Z" fill="#38BDF8" />
        </>,
        className
      );

    case 'logo-sakuku':
      // Sakuku BCA cerulean blue pocket + yellow smiling S curve
      return wrapTile(
        '#0072CE',
        <>
          <rect x="6.5" y="7" width="19" height="18" rx="6" fill="#FFFFFF" />
          <path d="M11 16.5c1.8 2.4 8.2 2.4 10 0" stroke="#FDB913" strokeWidth="3" strokeLinecap="round" />
          <text
            x="16"
            y="14"
            textAnchor="middle"
            fill="#0072CE"
            fontSize="5.4"
            fontWeight="900"
            fontFamily="ui-sans-serif, system-ui, sans-serif"
          >
            SAKUKU
          </text>
        </>,
        className
      );

    case 'logo-qris':
      // Official QRIS black & crimson red QR finder badge
      return wrapTile(
        '#FFFFFF',
        <>
          <rect x="4.5" y="4.5" width="9" height="9" rx="1.6" stroke="#111827" strokeWidth="2.2" />
          <rect x="7.5" y="7.5" width="3" height="3" fill="#111827" />
          <rect x="18.5" y="4.5" width="9" height="9" rx="1.6" stroke="#D71920" strokeWidth="2.2" />
          <rect x="21.5" y="7.5" width="3" height="3" fill="#D71920" />
          <rect x="4.5" y="18.5" width="9" height="9" rx="1.6" stroke="#111827" strokeWidth="2.2" />
          <rect x="7.5" y="21.5" width="3" height="3" fill="#111827" />
          <path d="M18 18h3.5v3.5H18zm5.5 0H27v3.5h-3.5zM18 23.5h3.5V27H18zm5.5 0H27V27h-3.5z" fill="#111827" />
        </>,
        className,
        true
      );

    case 'logo-rupiah':
      // Rupiah emerald-gold crisp badge
      return wrapTile(
        '#059669',
        <>
          <circle cx="16" cy="16" r="10.8" fill="#FDE047" stroke="#065F46" strokeWidth="1.6" />
          <text
            x="16"
            y="19.5"
            textAnchor="middle"
            fill="#065F46"
            fontSize="11"
            fontWeight="900"
            fontFamily="ui-sans-serif, system-ui, sans-serif"
          >
            Rp
          </text>
        </>,
        className
      );

    case 'logo-paypal':
      // PayPal official overlapping dark & light blue P monogram
      return wrapTile(
        '#FFFFFF',
        <>
          <path
            d="M11 6.5h7.2c3.2 0 5.1 1.6 4.6 4.6-.6 3.5-3 5.2-6.5 5.2h-2.4l-1.1 7H8.4l2.6-16.8Z"
            fill="#003087"
          />
          <path
            d="M13.5 10h6.8c2.9 0 4.6 1.5 4.2 4.2-.6 3.3-2.9 4.8-6.1 4.8h-2.2l-1 6.5h-4.1L13.5 10Z"
            fill="#0079C1"
          />
        </>,
        className,
        true
      );

    case 'logo-visa':
      // Official Visa deep navy + gold tip corner + bold italic VISA
      return wrapTile(
        '#1A1F71',
        <>
          <path d="M5 9.5h4.2l1.1 2.4H5V9.5Z" fill="#F7B600" />
          <text
            x="16"
            y="19.8"
            textAnchor="middle"
            fill="#FFFFFF"
            fontSize="9.6"
            fontWeight="900"
            fontStyle="italic"
            fontFamily="ui-sans-serif, system-ui, sans-serif"
            letterSpacing="0.4"
          >
            VISA
          </text>
        </>,
        className
      );

    case 'logo-mastercard':
      // Official Mastercard interlocking red & amber-orange discs
      return wrapTile(
        '#18181B',
        <>
          <circle cx="11.6" cy="16" r="7.4" fill="#EB001B" />
          <circle cx="20.4" cy="16" r="7.4" fill="#F79E1B" />
          <path
            d="M16 10.1a7.4 7.4 0 0 1 0 11.8 7.4 7.4 0 0 1 0-11.8Z"
            fill="#FF5F00"
          />
        </>,
        className
      );

    // ==========================================
    // LAYANAN, TOKO, OPERATOR & INVESTASI (39)
    // ==========================================
    case 'logo-tokopedia':
      // Tokopedia green owl shopping bag mascot
      return wrapTile(
        '#42B549',
        <>
          <path d="M11.5 10V8.2a4.5 4.5 0 0 1 9 0V10" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" />
          <rect x="6.5" y="10" width="19" height="16.5" rx="4.5" fill="#FFFFFF" />
          <circle cx="12.2" cy="16.8" r="3" fill="#42B549" />
          <circle cx="19.8" cy="16.8" r="3" fill="#42B549" />
          <circle cx="12.2" cy="16.8" r="1.4" fill="#18181B" />
          <circle cx="19.8" cy="16.8" r="1.4" fill="#18181B" />
          <polygon points="16,22.2 14,19.4 18,19.4" fill="#F59E0B" />
        </>,
        className
      );

    case 'logo-shopee':
      // Shopee vibrant orange shopping bag with bold white S
      return wrapTile(
        '#FFFFFF',
        <>
          <path d="M11.5 10.2V8.4a4.5 4.5 0 0 1 9 0v1.8" stroke="#EE4D2D" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M6 10.5h20l-1.5 15a2.4 2.4 0 0 1-2.4 2.2H9.9a2.4 2.4 0 0 1-2.4-2.2L6 10.5Z" fill="#EE4D2D" />
          <path
            d="M19.2 15.2c-.7-.7-1.7-1.1-3-1.1-1.8 0-3 .9-3 2.1 0 1.3 1.2 1.8 3 2.2 1.8.4 3 .9 3 2.3 0 1.4-1.3 2.3-3.2 2.3-1.4 0-2.6-.5-3.4-1.3"
            stroke="#FFFFFF"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
        </>,
        className,
        true
      );

    case 'logo-lazada':
      // Lazada signature pink-orange-navy 3D heart/L ribbon
      return wrapTile(
        '#0F146D',
        <>
          <path d="M16 25.5 6.5 17V9.8L16 14.5l9.5-4.7V17L16 25.5Z" fill="#FF007F" />
          <path d="M16 14.5 6.5 9.8 11.2 7.2 16 9.8l4.8-2.6 4.7 2.6-9.5 4.7Z" fill="#F36F21" />
        </>,
        className
      );

    case 'logo-blibli':
      // Blibli signature bright blue + happy b smile bag
      return wrapTile(
        '#0095DA',
        <>
          <circle cx="16" cy="17.2" r="8.2" fill="#FFFFFF" />
          <path d="M13.5 9.8V7.8a2.5 2.5 0 0 1 5 0v2" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M12.5 18.2c1.4 2 5.6 2 7 0" stroke="#0095DA" strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="13.2" cy="15" r="1.2" fill="#0095DA" />
          <circle cx="18.8" cy="15" r="1.2" fill="#0095DA" />
        </>,
        className
      );

    case 'logo-tiktok':
      // TikTok black + cyan/pink 3D layered musical note
      return wrapTile(
        '#010101',
        <>
          <path
            d="M17.4 6.5v12.8a4.6 4.6 0 1 1-3.8-4.5"
            stroke="#25F4EE"
            strokeWidth="3.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M17.4 8.2c1.2 2.8 3.6 4.4 6.3 4.6"
            stroke="#25F4EE"
            strokeWidth="3.2"
            strokeLinecap="round"
          />
          <path
            d="M19.2 7.2v12.8a4.6 4.6 0 1 1-3.8-4.5"
            stroke="#FE2C55"
            strokeWidth="3.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M19.2 8.9c1.2 2.8 3.6 4.4 6.3 4.6"
            stroke="#FE2C55"
            strokeWidth="3.2"
            strokeLinecap="round"
          />
          <path
            d="M18.3 6.8v12.8a4.6 4.6 0 1 1-3.8-4.5"
            stroke="#FFFFFF"
            strokeWidth="2.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M18.3 8.5c1.2 2.8 3.6 4.4 6.3 4.6"
            stroke="#FFFFFF"
            strokeWidth="2.8"
            strokeLinecap="round"
          />
        </>,
        className
      );

    case 'logo-bukalapak':
      // Bukalapak crimson-pink tile + bold BL fold
      return wrapTile(
        '#E31E52',
        <>
          <rect x="6.5" y="7" width="19" height="18" rx="4" fill="#FFFFFF" />
          <text
            x="16"
            y="19.6"
            textAnchor="middle"
            fill="#E31E52"
            fontSize="10.8"
            fontWeight="900"
            fontFamily="ui-sans-serif, system-ui, sans-serif"
          >
            BL
          </text>
        </>,
        className
      );

    case 'logo-gojek':
      // Gojek bright green + official Solv C-ring & dot
      return wrapTile(
        '#00AA13',
        <>
          <path
            d="M19.5 23.2a8.8 8.8 0 1 1 5.2-8"
            stroke="#FFFFFF"
            strokeWidth="3.8"
            strokeLinecap="round"
          />
          <circle cx="16" cy="16" r="3.4" fill="#FFFFFF" />
        </>,
        className
      );

    case 'logo-grab':
      // Grab emerald green + clean white double-stroke G
      return wrapTile(
        '#00B14F',
        <>
          <path
            d="M23.5 11.2A9.2 9.2 0 1 0 25 18.2h-7.8"
            stroke="#FFFFFF"
            strokeWidth="3.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path d="M25 18.2v4.3" stroke="#FFFFFF" strokeWidth="3.4" strokeLinecap="round" />
        </>,
        className
      );

    case 'logo-pln':
      // PLN official yellow box + red bolt + 3 blue horizontal wave bars
      return wrapTile(
        '#FFE600',
        <>
          <rect x="5" y="11" width="22" height="2" rx="1" fill="#0072BC" />
          <rect x="5" y="15" width="22" height="2" rx="1" fill="#0072BC" />
          <rect x="5" y="19" width="22" height="2" rx="1" fill="#0072BC" />
          <polygon points="18.5,4.8 10.5,16.5 15.8,16.5 13.5,27.2 21.5,15.2 16.2,15.2" fill="#E31E24" />
        </>,
        className
      );

    case 'logo-pdam':
      // PDAM fresh aqua water drop emblem
      return wrapTile(
        '#0284C7',
        <>
          <path
            d="M16 5.5s7.5 8.2 7.5 13.2a7.5 7.5 0 1 1-15 0c0-5 7.5-13.2 7.5-13.2Z"
            fill="#FFFFFF"
          />
          <path
            d="M11.5 19.5c1.5 1.8 4.2 2.4 6.5 1.3"
            stroke="#0284C7"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
        </>,
        className
      );

    case 'logo-bpjs':
      // BPJS Kesehatan signature emerald green & navy cross shield
      return wrapTile(
        '#FFFFFF',
        <>
          <path
            d="M16 4.5 25.5 8.5v7c0 5.8-4 10-9.5 12-5.5-2-9.5-6.2-9.5-12v-7L16 4.5Z"
            fill="#009A44"
          />
          <path d="M16 9.5v13M9.5 16h13" stroke="#FFFFFF" strokeWidth="3.6" strokeLinecap="round" />
          <circle cx="22.5" cy="9.5" r="3" fill="#0054A6" stroke="#FFFFFF" strokeWidth="1.2" />
        </>,
        className,
        true
      );

    case 'logo-telkomsel':
      // Telkomsel crimson red + iconic white/navy hex shard portal
      return wrapTile(
        '#EE1C25',
        <>
          <polygon points="16,5.5 25,11 25,21 16,26.5 7,21 7,11" fill="#FFFFFF" />
          <polygon points="16,9 21.8,12.5 21.8,19.5 16,23 10.2,19.5 10.2,12.5" fill="#EE1C25" />
          <polygon points="16,9 21.8,12.5 16,16 10.2,12.5" fill="#002B5C" />
        </>,
        className
      );

    case 'logo-xl':
      // XL Axiata signature deep blue + lime-green XL mark
      return wrapTile(
        '#004B93',
        <>
          <path d="M7.5 9.5 15.5 22.5M15.5 9.5 7.5 22.5" stroke="#FFFFFF" strokeWidth="3.4" strokeLinecap="round" />
          <path d="M18.5 9.5v13h6.2" stroke="#78BE20" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
        </>,
        className
      );

    case 'logo-indosat':
      // Indosat / IM3 warm red & yellow sun-dots emblem
      return wrapTile(
        '#ED1C24',
        <>
          <circle cx="23.5" cy="8.5" r="3.4" fill="#FDB913" />
          <text
            x="14.8"
            y="21.2"
            textAnchor="middle"
            fill="#FFFFFF"
            fontSize="10.2"
            fontWeight="900"
            fontFamily="ui-sans-serif, system-ui, sans-serif"
          >
            IM3
          </text>
        </>,
        className
      );

    case 'logo-tri':
      // Tri (3) magenta-orange bold 3
      return wrapTile(
        '#FFFFFF',
        <>
          <circle cx="16" cy="16" r="11.5" fill="#E6007E" />
          <text
            x="16"
            y="22.5"
            textAnchor="middle"
            fill="#FFFFFF"
            fontSize="18.5"
            fontWeight="900"
            fontFamily="ui-sans-serif, system-ui, sans-serif"
          >
            3
          </text>
        </>,
        className,
        true
      );

    case 'logo-smartfren':
      // Smartfren vibrant magenta-pink + crisp sf
      return wrapTile(
        '#ED0973',
        <>
          <text
            x="16"
            y="21.2"
            textAnchor="middle"
            fill="#FFFFFF"
            fontSize="13.5"
            fontWeight="900"
            fontStyle="italic"
            fontFamily="ui-sans-serif, system-ui, sans-serif"
          >
            sf
          </text>
        </>,
        className
      );

    case 'logo-indihome':
      // IndiHome signature red roof + stylized i wifi
      return wrapTile(
        '#E31E24',
        <>
          <path d="M6.5 15.5 16 7.5l9.5 8" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="16" cy="14" r="2" fill="#FFFFFF" />
          <rect x="14.3" y="17.5" width="3.4" height="7" rx="1.2" fill="#FFFFFF" />
        </>,
        className
      );

    case 'logo-biznet':
      // Biznet royal blue + cyan orbital speed curves
      return wrapTile(
        '#005BAC',
        <>
          <circle cx="16" cy="16" r="8.5" stroke="#38BDF8" strokeWidth="2.8" />
          <path d="M7.5 18.5c5.5-5 11.5-5 17 0" stroke="#FFFFFF" strokeWidth="2.8" strokeLinecap="round" />
          <circle cx="16" cy="11.2" r="2" fill="#FFFFFF" />
        </>,
        className
      );

    case 'logo-netflix':
      // Official Netflix black background + red folded N ribbon
      return wrapTile(
        '#141414',
        <>
          <rect x="9" y="6" width="3.8" height="20" fill="#B20710" />
          <rect x="19.2" y="6" width="3.8" height="20" fill="#B20710" />
          <polygon points="9,6 12.8,6 23,26 19.2,26" fill="#E50914" />
        </>,
        className
      );

    case 'logo-spotify':
      // Official Spotify green circle + 3 curved sound waves
      return wrapTile(
        '#1DB954',
        <>
          <path d="M8.5 12.2c4.8-1.4 10.6-1.1 15 1.1" stroke="#111827" strokeWidth="2.7" strokeLinecap="round" />
          <path d="M9.8 16.6c4-1.2 8.8-.9 12.4.9" stroke="#111827" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M11.2 20.8c3.1-.8 6.8-.6 9.6.8" stroke="#111827" strokeWidth="2.1" strokeLinecap="round" />
        </>,
        className
      );

    case 'logo-youtube':
      // Official YouTube red rounded rectangle + white play triangle
      return wrapTile(
        '#FFFFFF',
        <>
          <rect x="3.5" y="7" width="25" height="18" rx="5.5" fill="#FF0000" />
          <polygon points="13.5,11.6 21,16 13.5,20.4" fill="#FFFFFF" />
        </>,
        className,
        true
      );

    case 'logo-apple':
      // Official sleek Apple silhouette
      return wrapTile(
        '#18181B',
        <>
          <path
            d="M19.5 6.8c-1.1 1.2-2.6 2-4.1 1.8-.1-1.5.5-3 1.5-4.1 1.1-1.2 2.8-2 4-2.1.2 1.5-.4 3.1-1.4 4.4Z"
            fill="#FFFFFF"
          />
          <path
            d="M21.4 17c0-2.6 2.1-3.9 2.2-4-1.2-1.7-3-2-3.7-2-1.6-.2-3 .9-3.8.9-.8 0-2-.9-3.3-.9-1.7 0-3.3 1-4.1 2.5-1.7 3-.4 7.5 1.2 9.9.8 1.2 1.8 2.5 3.1 2.5 1.2 0 1.7-.8 3.2-.8 1.5 0 1.9.8 3.2.8 1.3 0 2.1-1.2 2.9-2.4.9-1.3 1.3-2.6 1.3-2.7-.1 0-2.2-.8-2.2-3.8Z"
            fill="#FFFFFF"
          />
        </>,
        className
      );

    case 'logo-google':
      // Official 4-color Google G
      return wrapTile(
        '#FFFFFF',
        <>
          <path
            d="M26.2 16.2c0-.8-.1-1.6-.2-2.3H16v4.4h5.7c-.2 1.4-1 2.6-2.2 3.3v2.8h3.6c2.1-1.9 3.1-4.8 3.1-8.2Z"
            fill="#4285F4"
          />
          <path
            d="M16 26.5c2.9 0 5.3-.9 7.1-2.6l-3.6-2.8c-1 .6-2.2 1-3.5 1-2.7 0-5-1.8-5.8-4.3H6.5v2.9c1.8 3.6 5.4 5.8 9.5 5.8Z"
            fill="#34A853"
          />
          <path
            d="M10.2 17.8c-.2-.6-.3-1.2-.3-1.8s.1-1.2.3-1.8v-2.9H6.5a10.4 10.4 0 0 0 0 9.4l3.7-2.9Z"
            fill="#FBBC05"
          />
          <path
            d="M16 9.9c1.6 0 3 .5 4.1 1.6l3-3C21.3 6.8 18.9 5.5 16 5.5c-4.1 0-7.7 2.2-9.5 5.8l3.7 2.9c.8-2.5 3.1-4.3 5.8-4.3Z"
            fill="#EA4335"
          />
        </>,
        className,
        true
      );

    case 'logo-indomaret':
      // Indomaret iconic Blue-Red-Yellow tri-band emblem
      return wrapTile(
        '#FFFFFF',
        <>
          <rect x="4" y="5.5" width="24" height="6.8" rx="2" fill="#0055A5" />
          <rect x="4" y="12.6" width="24" height="6.8" fill="#ED1C24" />
          <rect x="4" y="19.7" width="24" height="6.8" rx="2" fill="#FFCC00" />
          <text
            x="16"
            y="18"
            textAnchor="middle"
            fill="#FFFFFF"
            fontSize="6.6"
            fontWeight="900"
            fontFamily="ui-sans-serif, system-ui, sans-serif"
          >
            IDM
          </text>
        </>,
        className,
        true
      );

    case 'logo-alfamart':
      // Alfamart iconic crimson red + blue & yellow stripes
      return wrapTile(
        '#ED1C24',
        <>
          <rect x="1" y="21" width="30" height="4.5" fill="#004B93" />
          <rect x="1" y="25.5" width="30" height="5.5" fill="#FFD200" />
          <text
            x="16"
            y="16.8"
            textAnchor="middle"
            fill="#FFFFFF"
            fontSize="9"
            fontWeight="900"
            fontFamily="ui-sans-serif, system-ui, sans-serif"
          >
            Alfa
          </text>
        </>,
        className
      );

    case 'logo-superindo':
      // Super Indo red & gold shield crest
      return wrapTile(
        '#D71920',
        <>
          <circle cx="16" cy="16" r="10.5" fill="#FDB913" />
          <circle cx="16" cy="16" r="7.8" fill="#D71920" />
          <text
            x="16"
            y="18.6"
            textAnchor="middle"
            fill="#FFFFFF"
            fontSize="7.4"
            fontWeight="900"
            fontFamily="ui-sans-serif, system-ui, sans-serif"
          >
            S·I
          </text>
        </>,
        className
      );

    case 'logo-pertamina':
      // Pertamina official 3-chevron blue/green/red P emblem
      return wrapTile(
        '#FFFFFF',
        <>
          <polygon points="10.5,6.5 19.5,6.5 22,12 13,12" fill="#005596" />
          <polygon points="13,12.8 23.5,12.8 21,18.2 10.5,18.2" fill="#66B32E" />
          <polygon points="8.5,19 16.5,19 14,25.5 6,25.5" fill="#ED1C24" />
        </>,
        className,
        true
      );

    case 'logo-shell':
      // Official Shell golden scallop shell with bold red border
      return wrapTile(
        '#FFFFFF',
        <>
          <path
            d="M16 5.5C9.5 5.5 5.2 10.3 5.2 16.4c0 3.6 1.6 6.5 4.3 8.2L12 26.8h8l2.5-2.2c2.7-1.7 4.3-4.6 4.3-8.2 0-6.1-4.3-10.9-10.8-10.9Z"
            fill="#FBCE07"
            stroke="#DD1D21"
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <path
            d="M16 6v19M11.2 7.5 13.8 25M20.8 7.5 18.2 25"
            stroke="#DD1D21"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
        </>,
        className,
        true
      );

    case 'logo-kai':
      // KAI signature navy blue + orange speed mark
      return wrapTile(
        '#003366',
        <>
          <path d="M5 23.5 9.5 20.5h17.5l-4.5 3H5Z" fill="#F37021" />
          <text
            x="16"
            y="18"
            textAnchor="middle"
            fill="#FFFFFF"
            fontSize="10.2"
            fontWeight="900"
            fontStyle="italic"
            fontFamily="ui-sans-serif, system-ui, sans-serif"
          >
            KAI
          </text>
        </>,
        className
      );

    case 'logo-traveloka':
      // Traveloka signature sky blue + flying white bird silhouette
      return wrapTile(
        '#0194F3',
        <>
          <path
            d="M7 18.5c4.2 1 8.5-.2 12.2-3.5l5.8-5.5-2.2 7.2c-1 3.4-4.2 6.8-9.2 7.5-3.2.5-5.6-.7-6.6-2.5 2.4.2 4.8-.6 6.8-2.2-2.2.2-4.6-.1-6.8-1Z"
            fill="#FFFFFF"
          />
          <circle cx="19.5" cy="11.2" r="1.4" fill="#FFFFFF" />
        </>,
        className
      );

    case 'logo-tiketcom':
      // tiket.com royal blue + yellow dot ticket badge
      return wrapTile(
        '#0064D2',
        <>
          <rect x="5" y="9.5" width="22" height="13" rx="3" fill="#FFFFFF" />
          <circle cx="5" cy="16" r="2.6" fill="#0064D2" />
          <circle cx="27" cy="16" r="2.6" fill="#0064D2" />
          <circle cx="21" cy="14" r="2.2" fill="#FEDD00" />
          <text
            x="13.5"
            y="18.6"
            textAnchor="middle"
            fill="#0064D2"
            fontSize="7.4"
            fontWeight="900"
            fontFamily="ui-sans-serif, system-ui, sans-serif"
          >
            tkt
          </text>
        </>,
        className
      );

    case 'logo-starbucks':
      // Starbucks signature forest green twin-ring crest
      return wrapTile(
        '#FFFFFF',
        <>
          <circle cx="16" cy="16" r="12" fill="#00704A" />
          <circle cx="16" cy="16" r="8.2" stroke="#FFFFFF" strokeWidth="1.5" />
          <polygon points="16,9.5 17.5,13 21,13 18.2,15.2 19.3,18.8 16,16.6 12.7,18.8 13.8,15.2 11,13 14.5,13" fill="#FFFFFF" />
          <circle cx="16" cy="21" r="1.6" fill="#FFFFFF" />
        </>,
        className,
        true
      );

    case 'logo-mcd':
      // Official McDonald's red + Golden Arches M
      return wrapTile(
        '#DA291C',
        <>
          <path
            d="M6.5 23.5V12.8c0-4.2 2.2-6.5 4.7-6.5s4.8 2.4 4.8 7.6c0-5.2 2.3-7.6 4.8-7.6s4.7 2.3 4.7 6.5v10.7"
            stroke="#FFC72C"
            strokeWidth="3.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>,
        className
      );

    case 'logo-kfc':
      // Official KFC red-white vertical stripes + crisp KFC wordmark
      return wrapTile(
        '#FFFFFF',
        <>
          <rect x="4" y="4" width="5.5" height="24" rx="1.5" fill="#E4002B" />
          <rect x="22.5" y="4" width="5.5" height="24" rx="1.5" fill="#E4002B" />
          <rect x="5.5" y="10" width="21" height="12" rx="2.5" fill="#18181B" />
          <text
            x="16"
            y="18.8"
            textAnchor="middle"
            fill="#FFFFFF"
            fontSize="8.4"
            fontWeight="900"
            fontStyle="italic"
            fontFamily="ui-sans-serif, system-ui, sans-serif"
          >
            KFC
          </text>
        </>,
        className,
        true
      );

    case 'logo-jne':
      // JNE signature navy blue + red speed stripe
      return wrapTile(
        '#003399',
        <>
          <path d="M4.5 21.5 9 18.5h18.5l-4.5 3H4.5Z" fill="#E31E24" />
          <text
            x="16"
            y="16.8"
            textAnchor="middle"
            fill="#FFFFFF"
            fontSize="9.8"
            fontWeight="900"
            fontStyle="italic"
            fontFamily="ui-sans-serif, system-ui, sans-serif"
          >
            JNE
          </text>
        </>,
        className
      );

    case 'logo-jnt':
      // J&T Express vivid red + crisp white J&T
      return wrapTile(
        '#E60012',
        <>
          <text
            x="16"
            y="19.8"
            textAnchor="middle"
            fill="#FFFFFF"
            fontSize="10.2"
            fontWeight="900"
            fontStyle="italic"
            fontFamily="ui-sans-serif, system-ui, sans-serif"
          >
            J&amp;T
          </text>
        </>,
        className
      );

    case 'logo-bibit':
      // Bibit signature emerald green + twin sprouting leaves
      return wrapTile(
        '#00AB6B',
        <>
          <path d="M16 25V13.5" stroke="#FFFFFF" strokeWidth="2.6" strokeLinecap="round" />
          <path d="M16 14.5c0-4.5 3.6-7.2 8-6.8-.3 4.4-3.1 7.3-8 6.8Z" fill="#FFFFFF" />
          <path d="M16 17.5c0-4-3.2-6.4-7.2-6 .3 3.9 2.8 6.5 7.2 6Z" fill="#A7F3D0" />
        </>,
        className
      );

    case 'logo-ajaib':
      // Ajaib royal blue + magic four-point sparkle diamond
      return wrapTile(
        '#2E5BFF',
        <>
          <path
            d="M16 5.5c.8 6.2 2.3 7.7 8.5 8.5-6.2.8-7.7 2.3-8.5 8.5-.8-6.2-2.3-7.7-8.5-8.5 6.2-.8 7.7-2.3 8.5-8.5Z"
            fill="#FFFFFF"
          />
          <circle cx="22.8" cy="22.8" r="2.2" fill="#FDE047" />
        </>,
        className
      );

    case 'logo-pegadaian':
      // Pegadaian emerald green + gold-lime scales emblem
      return wrapTile(
        '#007A3D',
        <>
          <path d="M8 12.5h16M16 8v15M11.5 23h9" stroke="#FFFFFF" strokeWidth="2.3" strokeLinecap="round" />
          <path d="M7.5 18.5a3.5 3.5 0 0 0 6.5 0H7.5ZM18 18.5a3.5 3.5 0 0 0 6.5 0H18Z" fill="#A6CE39" />
          <circle cx="16" cy="7.8" r="1.8" fill="#FDB913" />
        </>,
        className
      );

    default:
      return null;
  }
}
