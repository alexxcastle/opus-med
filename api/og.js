import { ImageResponse } from '@vercel/og';

export const config = { runtime: 'edge' };

function hubCard() {
  const rows = [
    ['01', 'Heart Transplant', '58 steps · Live', true],
    ['02', 'CABG On / Off-Pump', '42 steps · Live', true],
    ['03', 'Carotid TEA / EEA', '38 steps · Live', true],
    ['04', 'Fem-Pop Bypass', '40 steps · Live', true],
    ['05', 'Neonatal Coarctation', '34 steps · Live', true],
    ['06', 'Pyloromyotomy', '15 steps · Live', true],
    ['07', 'Chronic Subdural', '26 steps · Live', true],
    ['08', 'VP Shunt', '39 steps · Live', true],
    ['09', 'Acute Epidural', '34 steps · Live', true],
  ];

  return new ImageResponse(
    {
      type: 'div',
      props: {
        style: {
          width: '1200px',
          height: '630px',
          display: 'flex',
          position: 'relative',
          backgroundColor: '#ffffff',
          overflow: 'hidden',
          fontFamily: 'sans-serif',
        },
        children: [
          // Subtle geometric wireframe background
          {
            type: 'svg',
            props: {
              width: '1200',
              height: '630',
              viewBox: '0 0 1200 630',
              style: { position: 'absolute', top: '0px', left: '0px' },
              children: [
                { type: 'polygon', props: { points: '120,76 184,113 184,187 120,224 56,187 56,113', fill: 'none', stroke: 'rgba(17,20,24,0.09)', strokeWidth: '1.3' } },
                { type: 'polygon', props: { points: '142,102 184,126 184,174 142,198 100,174 100,126', fill: 'none', stroke: 'rgba(17,20,24,0.06)', strokeWidth: '1' } },
                { type: 'rect', props: { x: '520', y: '44', width: '132', height: '78', fill: 'none', stroke: 'rgba(17,20,24,0.08)', strokeWidth: '1.2' } },
                { type: 'rect', props: { x: '540', y: '62', width: '132', height: '78', fill: 'none', stroke: 'rgba(17,20,24,0.05)', strokeWidth: '1' } },
                { type: 'line', props: { x1: '520', y1: '44', x2: '540', y2: '62', stroke: 'rgba(17,20,24,0.07)', strokeWidth: '1' } },
                { type: 'line', props: { x1: '652', y1: '122', x2: '672', y2: '140', stroke: 'rgba(17,20,24,0.07)', strokeWidth: '1' } },
              ],
            },
          },
          // Left editorial stack
          {
            type: 'div',
            props: {
              style: {
                position: 'relative',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'center',
                padding: '64px 56px 64px 72px',
                width: '720px',
                height: '630px',
              },
              children: [
                {
                  type: 'div',
                  props: {
                    style: { width: '44px', height: '4px', backgroundColor: '#b91c1c', marginBottom: '22px' },
                  },
                },
                {
                  type: 'div',
                  props: {
                    style: {
                      fontSize: '16px',
                      fontWeight: 700,
                      letterSpacing: '0.16em',
                      color: '#55606d',
                      marginBottom: '12px',
                    },
                    children: 'COMMUNITY HUB · UPDATES & CLINICAL FEEDBACK',
                  },
                },
                {
                  type: 'div',
                  props: {
                    style: {
                      fontSize: '96px',
                      fontWeight: 800,
                      lineHeight: 0.94,
                      letterSpacing: '-0.035em',
                      color: '#111418',
                      marginBottom: '22px',
                    },
                    children: 'Opus Med',
                  },
                },
                {
                  type: 'div',
                  props: {
                    style: {
                      fontSize: '26px',
                      lineHeight: 1.34,
                      color: '#374151',
                      marginBottom: '34px',
                      maxWidth: '560px',
                    },
                    children: 'Release alerts, source-available repository, and feedback from clinicians & medical students.',
                  },
                },
                {
                  type: 'div',
                  props: {
                    style: { display: 'flex', gap: '12px', alignItems: 'center' },
                    children: [
                      {
                        type: 'div',
                        props: {
                          style: {
                            display: 'flex',
                            padding: '11px 20px',
                            borderRadius: '8px',
                            backgroundColor: '#111418',
                            color: '#ffffff',
                            fontSize: '18px',
                            fontWeight: 700,
                          },
                          children: 'opusmed.app/hub',
                        },
                      },
                      {
                        type: 'div',
                        props: {
                          style: {
                            display: 'flex',
                            padding: '11px 18px',
                            borderRadius: '8px',
                            backgroundColor: '#ffffff',
                            border: '1.5px solid rgba(17,20,24,0.2)',
                            color: '#111418',
                            fontSize: '17px',
                            fontWeight: 700,
                          },
                          children: 'Star on GitHub',
                        },
                      },
                    ],
                  },
                },
              ],
            },
          },
          // Right miniature Black Surgical Casebook card
          {
            type: 'div',
            props: {
              style: {
                position: 'relative',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: '480px',
                height: '630px',
                paddingRight: '56px',
              },
              children: [
                {
                  type: 'div',
                  props: {
                    style: {
                      width: '400px',
                      display: 'flex',
                      flexDirection: 'column',
                      backgroundColor: '#111418',
                      borderRadius: '8px 16px 16px 8px',
                      borderLeft: '14px solid #1f242c',
                      padding: '28px 26px',
                      color: '#ffffff',
                      boxShadow: '0 24px 56px rgba(17,20,24,0.22)',
                    },
                    children: [
                      {
                        type: 'div',
                        props: {
                          style: {
                            fontSize: '11px',
                            fontWeight: 700,
                            letterSpacing: '0.16em',
                            color: '#8c96a3',
                            marginBottom: '6px',
                          },
                          children: 'OPUS MED · SURGICAL CASEBOOK',
                        },
                      },
                      {
                        type: 'div',
                        props: {
                          style: {
                            fontSize: '26px',
                            fontWeight: 800,
                            color: '#ffffff',
                            paddingBottom: '16px',
                            marginBottom: '14px',
                            borderBottom: '1px solid rgba(255,255,255,0.12)',
                          },
                          children: 'Operative Index',
                        },
                      },
                      ...rows.map(([num, title, sub, active]) => ({
                        type: 'div',
                        props: {
                          style: {
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            padding: '4px 12px',
                            marginBottom: '5px',
                            borderRadius: '8px',
                            backgroundColor: active ? 'rgba(255,255,255,0.09)' : 'transparent',
                            borderLeft: active ? '3px solid #d92d20' : '3px solid transparent',
                          },
                          children: [
                            {
                              type: 'div',
                              props: {
                                style: { display: 'flex', alignItems: 'center', gap: '12px' },
                                children: [
                                  {
                                    type: 'div',
                                    props: {
                                      style: { fontSize: '13px', fontWeight: 700, color: active ? '#ff6b5e' : '#6b7582' },
                                      children: num,
                                    },
                                  },
                                  {
                                    type: 'div',
                                    props: {
                                      style: { display: 'flex', flexDirection: 'column' },
                                      children: [
                                        {
                                          type: 'div',
                                          props: {
                                            style: { fontSize: '16px', fontWeight: 700, color: active ? '#ffffff' : '#9aa4b0' },
                                            children: title,
                                          },
                                        },
                                        {
                                          type: 'div',
                                          props: {
                                            style: { fontSize: '12px', color: '#7c8794' },
                                            children: sub,
                                          },
                                        },
                                      ],
                                    },
                                  },
                                ],
                              },
                            },
                            {
                              type: 'div',
                              props: {
                                style: {
                                  fontSize: '11px',
                                  fontWeight: 700,
                                  padding: '3px 8px',
                                  borderRadius: '5px',
                                  backgroundColor: active ? '#ffffff' : 'rgba(255,255,255,0.06)',
                                  color: active ? '#111418' : '#7c8794',
                                },
                                children: active ? 'LIVE' : 'SOON',
                              },
                            },
                          ],
                        },
                      })),
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
    { width: 1200, height: 630 }
  );
}

export default function handler(req) {
  const url = new URL(req.url);
  if (url.searchParams.get('page') === 'hub') {
    return hubCard();
  }

  const heartUrl = 'https://opusmed.vercel.app/thumb.jpg';

  return new ImageResponse(
    {
      type: 'div',
      props: {
        style: {
          width: '1200px',
          height: '630px',
          display: 'flex',
          position: 'relative',
          backgroundColor: '#ffffff',
          overflow: 'hidden',
          fontFamily: 'sans-serif',
        },
        children: [
          {
            type: 'div',
            props: {
              style: {
                position: 'absolute',
                top: '0px',
                right: '0px',
                width: '520px',
                height: '630px',
                overflow: 'hidden',
                display: 'flex',
              },
              children: [
                {
                  type: 'img',
                  props: {
                    src: heartUrl,
                    width: 1200,
                    height: 630,
                    style: {
                      position: 'absolute',
                      top: '0px',
                      left: '-520px',
                      width: '1200px',
                      height: '630px',
                    },
                  },
                },
                {
                  type: 'div',
                  props: {
                    style: {
                      position: 'absolute',
                      top: '0px',
                      left: '0px',
                      width: '180px',
                      height: '630px',
                      backgroundImage: 'linear-gradient(90deg, #ffffff 0%, rgba(255,255,255,0) 100%)',
                    },
                  },
                },
              ],
            },
          },
          {
            type: 'svg',
            props: {
              width: '720',
              height: '630',
              viewBox: '0 0 720 630',
              style: { position: 'absolute', top: '0px', left: '0px' },
              children: [
                { type: 'polygon', props: { points: '560,64 624,101 624,175 560,212 496,175 496,101', fill: 'none', stroke: 'rgba(17,20,24,0.11)', strokeWidth: '1.4' } },
                { type: 'polygon', props: { points: '582,92 624,116 624,164 582,188 540,164 540,116', fill: 'none', stroke: 'rgba(17,20,24,0.07)', strokeWidth: '1' } },
                { type: 'rect', props: { x: '36', y: '34', width: '126', height: '74', fill: 'none', stroke: 'rgba(17,20,24,0.08)', strokeWidth: '1.2' } },
                { type: 'rect', props: { x: '54', y: '50', width: '126', height: '74', fill: 'none', stroke: 'rgba(17,20,24,0.05)', strokeWidth: '1' } },
                { type: 'line', props: { x1: '36', y1: '34', x2: '54', y2: '50', stroke: 'rgba(17,20,24,0.07)', strokeWidth: '1' } },
                { type: 'line', props: { x1: '162', y1: '108', x2: '180', y2: '124', stroke: 'rgba(17,20,24,0.07)', strokeWidth: '1' } },
              ],
            },
          },
          {
            type: 'div',
            props: {
              style: {
                position: 'relative',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'center',
                padding: '64px 72px',
                width: '740px',
                height: '630px',
              },
              children: [
                {
                  type: 'div',
                  props: {
                    style: { width: '44px', height: '4px', backgroundColor: '#b91c1c', marginBottom: '22px' },
                  },
                },
                {
                  type: 'div',
                  props: {
                    style: {
                      fontSize: '17px',
                      fontWeight: 700,
                      letterSpacing: '0.16em',
                      color: '#55606d',
                      marginBottom: '12px',
                    },
                    children: 'INTERACTIVE 3D SURGICAL ATLAS',
                  },
                },
                {
                  type: 'div',
                  props: {
                    style: {
                      fontSize: '96px',
                      fontWeight: 800,
                      lineHeight: 0.94,
                      letterSpacing: '-0.035em',
                      color: '#111418',
                      marginBottom: '22px',
                    },
                    children: 'Opus Med',
                  },
                },
                {
                  type: 'div',
                  props: {
                    style: {
                      fontSize: '27px',
                      lineHeight: 1.32,
                      color: '#374151',
                      marginBottom: '34px',
                      maxWidth: '500px',
                    },
                    children: 'Perform real surgical procedures in the browser, step by step.',
                  },
                },
                // Live cases, two per row (Satori lays out flex children, so each row is its own box)
                ...[
                  ['01  Heart Transplant', '02  CABG Bypass'],
                  ['03  Carotid TEA / EEA', '04  Fem-Pop Bypass'],
                  ['05  Neonatal Coarctation', '06  Pyloromyotomy'],
                  ['07  Chronic Subdural', '08  VP Shunt', '09  Acute Epidural'],
                ].map((row, r) => ({
                  type: 'div',
                  props: {
                    style: { display: 'flex', gap: '12px', marginBottom: r === 3 ? '22px' : '8px' },
                    children: row.map((label, c) => ({
                      type: 'div',
                      props: {
                        style: {
                          display: 'flex',
                          padding: '7px 15px',
                          borderRadius: '8px',
                          backgroundColor: r || c ? '#ffffff' : '#111418',
                          border: r || c ? '1.5px solid rgba(17,20,24,0.22)' : '1.5px solid #111418',
                          color: r || c ? '#111418' : '#ffffff',
                          fontSize: '18px',
                          fontWeight: 700,
                        },
                        children: label,
                      },
                    })),
                  },
                })),
                {
                  type: 'div',
                  props: {
                    style: { fontSize: '16px', color: '#55606d', letterSpacing: '0.02em' },
                    children: 'Published clinical sources · Free · No account',
                  },
                },
              ],
            },
          },
        ],
      },
    },
    { width: 1200, height: 630 }
  );
}
