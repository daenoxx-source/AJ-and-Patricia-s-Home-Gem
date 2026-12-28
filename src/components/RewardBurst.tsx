import { useEffect, useState } from 'react';

export interface Reward { id: number; gains: string[] }

const CSS = `
  .reward-burst { position: fixed; left: 50%; top: 28%; z-index: 9999; transform: translateX(-50%);
    display: flex; flex-direction: column; align-items: center; gap: 6px; pointer-events: none; }
  .reward-burst span { padding: 6px 14px; border: 2px solid #d39a5d; border-radius: 999px; background: #32170e;
    color: #ffe9c7; font-weight: 700; white-space: nowrap; animation: reward-float 1.6s ease-out both; }
  @keyframes reward-float {
    0% { opacity: 0; transform: translateY(14px) scale(.8); }
    18% { opacity: 1; transform: translateY(0) scale(1.08); }
    75% { opacity: 1; transform: translateY(-20px) scale(1); }
    100% { opacity: 0; transform: translateY(-38px); }
  }
  @media (prefers-reduced-motion: reduce) { .reward-burst span { animation: none; } }
`;

export function RewardBurst({ reward }: { reward: Reward | null }) {
  const [visible, setVisible] = useState<Reward | null>(null);

  useEffect(() => {
    if (!reward) return;
    setVisible(reward);
    const timer = window.setTimeout(() => setVisible(null), 1700);
    return () => window.clearTimeout(timer);
  }, [reward]);

  return (
    <div className="reward-burst" role="status">
      <style>{CSS}</style>
      {visible?.gains.map((gain) => <span key={`${visible.id}-${gain}`}>{gain}</span>)}
    </div>
  );
}
