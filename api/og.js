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
          backgroundColor: '#ffffff',
          overflow: 'hidden',
          fontFamily: 'sans-serif',
        },
        children: [
          // Clipped right-hand window showing ONLY the clean 3D heart (x=485..1200 of thumb.jpg, zero old text)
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
                // Soft pure-white fade on the left edge of the heart window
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
          // Subtle geometric wireframe SVG lines on pure white left panel
          {
            type: 'svg',
            props: {
              width: '720',
              height: '630',
              viewBox: '0 0 720 630',
              style: {
                position: 'absolute',
                top: '0px',
                left: '0px',
              },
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
          // Editorial left typography stack on pure white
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
                    style: {
                      width: '44px',
                      height: '4px',
                      backgroundColor: '#b91c1c',
                      marginBottom: '22px',
                    },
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
                      fontSize: '102px',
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
                            borderRadius: '8px',
                            backgroundColor: '#111418',
                            color: '#ffffff',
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
                            borderRadius: '8px',
                            backgroundColor: '#ffffff',
                            border: '1.5px solid rgba(17,20,24,0.22)',
                            color: '#111418',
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
                      color: '#55606d',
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
