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
          // Cleanly framed 3D beating heart on the right side
          {
            type: 'img',
            props: {
              src: heartUrl,
              width: 1200,
              height: 630,
              style: {
                position: 'absolute',
                top: 0,
                left: '165px',
                width: '1200px',
                height: '630px',
                objectFit: 'cover',
              },
            },
          },
          // Pure white architectural gradient blending left panel into 3D heart
          {
            type: 'div',
            props: {
              style: {
                position: 'absolute',
                inset: 0,
                background: 'linear-gradient(90deg, #ffffff 0%, #ffffff 48%, rgba(255,255,255,0.92) 58%, rgba(255,255,255,0) 78%)',
              },
            },
          },
          // Subtle geometric hexagon & rectangle wireframe lines over white left panel
          {
            type: 'svg',
            props: {
              width: '740',
              height: '630',
              viewBox: '0 0 740 630',
              style: {
                position: 'absolute',
                top: 0,
                left: 0,
              },
              children: [
                { type: 'polygon', props: { points: '540,60 610,100 610,180 540,220 470,180 470,100', fill: 'none', stroke: 'rgba(13,17,23,0.12)', strokeWidth: '1.5' } },
                { type: 'polygon', props: { points: '565,92 612,119 612,173 565,200 518,173 518,119', fill: 'none', stroke: 'rgba(13,17,23,0.08)', strokeWidth: '1' } },
                { type: 'rect', props: { x: '36', y: '34', width: '130', height: '78', fill: 'none', stroke: 'rgba(13,17,23,0.09)', strokeWidth: '1.2' } },
                { type: 'rect', props: { x: '56', y: '52', width: '130', height: '78', fill: 'none', stroke: 'rgba(13,17,23,0.06)', strokeWidth: '1' } },
                { type: 'line', props: { x1: '36', y1: '34', x2: '56', y2: '52', stroke: 'rgba(13,17,23,0.08)', strokeWidth: '1' } },
                { type: 'line', props: { x1: '166', y1: '112', x2: '186', y2: '130', stroke: 'rgba(13,17,23,0.08)', strokeWidth: '1' } },
                { type: 'circle', props: { cx: '540', cy: '60', r: '3.5', fill: '#d92d20' } },
                { type: 'circle', props: { cx: '36', cy: '34', r: '3', fill: '#d92d20' } },
              ],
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
                      backgroundColor: '#d92d20',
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
                      color: '#525d68',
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
                      color: '#0d1117',
                      marginBottom: '22px',
                    },
                    children: 'Opus Med',
                  },
                },
                {
                  type: 'div',
                  props: {
                    style: {
                      fontSize: '28px',
                      lineHeight: 1.32,
                      color: '#374151',
                      marginBottom: '34px',
                      maxWidth: '510px',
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
                            backgroundColor: '#0d1117',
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
                            border: '1.5px solid rgba(13,17,23,0.22)',
                            color: '#0d1117',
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
                      color: '#525d68',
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
