import { ImageResponse } from 'next/og';
import { getShareSummary } from '@/server/campaign-service';

export const alt = 'A finished paid-ads simulation run: profit after ads and ROAS';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

const inr = (n: number) => `${n < 0 ? '−' : ''}₹${Math.abs(Math.round(n)).toLocaleString('en-IN')}`;

export default async function Image({ params }: { params: Promise<{ campaignId: string }> }) {
  const { campaignId } = await params;
  const s = await getShareSummary(campaignId);

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: '64px',
          background: '#e8b84f',
          color: '#0b3a2a',
          fontSize: 32,
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <div style={{ fontSize: 30, fontWeight: 700 }}>GrowthLab</div>
          <div style={{ fontSize: 52, fontWeight: 700, marginTop: 16 }}>{s ? s.briefTitle : 'A simulated ad campaign'}</div>
        </div>
        {s ? (
          <div style={{ display: 'flex', gap: 64, alignItems: 'flex-end' }}>
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <div style={{ fontSize: 26, color: '#1f4a39' }}>Profit after ads</div>
              <div style={{ fontSize: 132, fontWeight: 700, letterSpacing: -6, lineHeight: 1, color: s.deliveredProfit >= 0 ? '#0b3a2a' : '#a32410' }}>{inr(s.deliveredProfit)}</div>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <div style={{ fontSize: 26, color: '#1f4a39' }}>Platform ROAS</div>
              <div style={{ fontSize: 72, fontWeight: 700 }}>{`${s.platformRoas.toFixed(2)}×`}</div>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <div style={{ fontSize: 26, color: '#1f4a39' }}>Grade</div>
              <div style={{ fontSize: 72, fontWeight: 700 }}>{s.grade}</div>
            </div>
          </div>
        ) : (
          <div style={{ display: 'flex' }}>Run a free 7-day demo</div>
        )}
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 24, color: '#1f4a39' }}>
          <div>Can you beat this?</div>
          <div>Modelled results. Free to play.</div>
        </div>
      </div>
    ),
    { ...size },
  );
}
