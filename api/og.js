import { ImageResponse } from '@vercel/og';

export const config = { runtime: 'edge' };

export default function handler(req) {
  const origin = new URL(req.url).origin;
  const heartUrl = `${origin}/thumb.jpg`;

  return new ImageResponse(
    {
      type: 'div',
      props: {
        style: {
          width: '1200px',
          height: '630px',
          display: 'flex',
          position: 'relative',
          backgroundColor: '#041921',
          overflow: 'hidden',
          fontFamily: 'sans-serif',
        },
        children: [
          // Right-side authentic 3D heart render from the game engine
          {
            type: 'img',
            props: {
              src: heartUrl,
              width: 1200,
              height: 630,
              style: {
                position: 'absolute',
                top: 0,
                left: '140px',
                width: '1200px',
                height: '630px',
                objectFit: 'cover',
              },
            },
          },
          // Seamless surgical dark-teal gradient masking left side cleanly
          {
            type: 'div',
            props: {
              style: {
                position: 'absolute',
                inset: 0,
                background: 'linear-gradient(90deg, #041921 0%, #041921 44%, rgba(4,25,33,0.92) 56%, rgba(4,25,33,0) 76%)',
              },
            },
          },
          // Editorial left typography stack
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
                height: '100%',
              },
              children: [
                {
                  type: 'div',
                  props: {
                    style: {
                      width: '48px',
                      height: '4px',
                      backgroundColor: '#e0382e',
                      marginBottom: '22px',
                    },
                  },
                },
                {
                  type: 'div',
                  props: {
                    style: {
                      fontSize: '18px',
                      fontWeight: 700,
                      letterSpacing: '0.16em',
                      color: '#8cc7d1',
                      marginBottom: '12px',
                    },
                    children: 'INTERACTIVE 3D SURGICAL ATLAS',
                  },
                },
                {
                  type: 'div',
                  props: {
                    style: {
                      fontSize: '104px',
                      fontWeight: 800,
                      lineHeight: 0.94,
                      letterSpacing: '-0.03em',
                      color: '#f4f8f7',
                      marginBottom: '22px',
                    },
                    children: 'Opus Med',
                  },
                },
                {
                  type: 'div',
                  props: {
                    style: {
                      fontSize: '29px',
                      lineHeight: 1.32,
                      color: '#c4dbde',
                      marginBottom: '34px',
                      maxWidth: '520px',
                    },
                    children: 'Perform real surgical procedures in the browser, step by step.',
                  },
                },
                {
                  type: 'div',
                  props: {
                    style: {
                      display: 'flex',
                      gap: '14px',
                      marginBottom: '28px',
                    },
                    children: [
                      {
                        type: 'div',
                        props: {
                          style: {
                            display: 'flex',
                            padding: '10px 18px',
                            borderRadius: '7px',
                            backgroundColor: 'rgba(14, 58, 71, 0.92)',
                            border: '1.5px solid rgba(56, 132, 148, 0.85)',
                            color: '#f4f8f7',
                            fontSize: '18px',
                            fontWeight: 700,
                          },
                          children: '01  Heart Transplant',
                        },
                      },
                      {
                        type: 'div',
                        props: {
                          style: {
                            display: 'flex',
                            padding: '10px 18px',
                            borderRadius: '7px',
                            backgroundColor: 'rgba(14, 58, 71, 0.92)',
                            border: '1.5px solid rgba(56, 132, 148, 0.85)',
                            color: '#f4f8f7',
                            fontSize: '18px',
                            fontWeight: 700,
                          },
                          children: '02  CABG Bypass',
                        },
                      },
                    ],
                  },
                },
                {
                  type: 'div',
                  props: {
                    style: {
                      fontSize: '16px',
                      color: '#8cc7d1',
                      letterSpacing: '0.02em',
                    },
                    children: 'Peer-reviewed protocols · Real physiology · WebGL 2',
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
