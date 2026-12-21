import { useEffect, useRef } from 'react';
import { GameController } from './game/GameController';

export default function App() {
  const host = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!host.current) return;
    const g = new GameController(host.current);
    return () => { (window as any).__scp = undefined; void g; };
  }, []);
  return <div ref={host} className="game-host" />;
}
