import React, { useEffect, useRef, useState } from 'react';
import { Engine } from './game/Engine';
import { GameState, CloneProfile, TelemetryData, WeaponType } from './game/types';
import { motion, AnimatePresence } from 'motion/react';
import { Shield, Zap, Target, Brain, RotateCcw, Play, AlertTriangle } from 'lucide-react';

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<Engine | null>(null);
  const [gameState, setGameState] = useState<GameState>({
    score: 0,
    wave: 1,
    weaponLevel: 1,
    clones: [],
    status: 'start',
  });

  const mousePos = useRef({ x: 0, y: 0 });
  const keys = useRef<Set<string>>(new Set());

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || gameState.status !== 'playing') return;

    const container = canvas.parentElement;
    if (!container) return;

    const resizeCanvas = () => {
      const rect = container.getBoundingClientRect();
      canvas.width = rect.width;
      canvas.height = rect.height;
      if (engineRef.current) {
        engineRef.current.width = rect.width;
        engineRef.current.height = rect.height;
      }
    };

    resizeCanvas();
    const resizeObserver = new ResizeObserver(resizeCanvas);
    resizeObserver.observe(container);

    const ctx = canvas.getContext('2d')!;
    if (!engineRef.current) {
        engineRef.current = new Engine(ctx, (telemetry) => {
            setGameState(prev => ({ ...prev, status: 'analyzing' }));
            // Small delay to let the UI transition before heavy AI call
            setTimeout(() => analyzeRun(telemetry), 500);
        });
        engineRef.current.init(gameState.clones);
    }

    let lastTime = performance.now();
    let frameId: number;

    const loop = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.1); // Cap dt to prevent huge jumps
      lastTime = now;

      if (engineRef.current) {
        const rect = canvas.getBoundingClientRect();
        
        // Update inputs
        engineRef.current.input = {
          x: (keys.current.has('a') || keys.current.has('arrowleft') ? -1 : 0) + (keys.current.has('d') || keys.current.has('arrowright') ? 1 : 0),
          y: (keys.current.has('w') || keys.current.has('arrowup') ? -1 : 0) + (keys.current.has('s') || keys.current.has('arrowdown') ? 1 : 0),
          dash: keys.current.has(' '),
        };
        
        engineRef.current.aim = {
          pos: { 
            x: (mousePos.current.x - rect.left) * (canvas.width / rect.width), 
            y: (mousePos.current.y - rect.top) * (canvas.height / rect.height) 
          },
          fire: keys.current.has('click'),
        };

        try {
          engineRef.current.update(dt);
          engineRef.current.draw();
        } catch (e) {
          console.error("Engine update error:", e);
        }
        
        // Use a throttle for state updates to avoid React overhead in the loop
        if (Math.random() < 0.05) {
          setGameState(prev => {
            if (prev.score === engineRef.current?.score && prev.wave === engineRef.current?.wave && prev.weaponLevel === engineRef.current?.player?.weaponLevel) return prev;
            return { 
                ...prev, 
                score: engineRef.current?.score || 0,
                wave: engineRef.current?.wave || 1,
                weaponLevel: engineRef.current?.player?.weaponLevel || 1
            };
          });
        }
      }

      frameId = requestAnimationFrame(loop);
    };

    frameId = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(frameId);
      resizeObserver.disconnect();
      engineRef.current = null;
    };
  }, [gameState.status]);

  const analyzeRun = async (telemetry: TelemetryData) => {
    try {
      const res = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ telemetry }),
      });
      const profile: CloneProfile = await res.json();
      
      setGameState(prev => ({
        ...prev,
        status: 'gameover',
        clones: [...prev.clones, profile],
        lastRunAnalysis: profile
      }));
    } catch (error) {
      console.error(error);
      setGameState(prev => ({ ...prev, status: 'gameover' }));
    }
  };

  const startGame = () => {
    setGameState(prev => ({ ...prev, status: 'playing', score: 0, wave: 1, weaponLevel: 1 }));
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => keys.current.add(e.key.toLowerCase());
    const handleKeyUp = (e: KeyboardEvent) => keys.current.delete(e.key.toLowerCase());
    const handleMouseDown = () => keys.current.add('click');
    const handleMouseUp = () => keys.current.delete('click');
    const handleMouseMove = (e: MouseEvent) => {
      mousePos.current = { x: e.clientX, y: e.clientY };
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('mousedown', handleMouseDown);
    window.addEventListener('mouseup', handleMouseUp);
    window.addEventListener('mousemove', handleMouseMove);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('mousedown', handleMouseDown);
      window.removeEventListener('mouseup', handleMouseUp);
      window.removeEventListener('mousemove', handleMouseMove);
    };
  }, []);

  return (
    <div className="fixed inset-0 bg-[#050505] text-[#e0e0e0] font-sans overflow-hidden select-none flex flex-col p-6">
      <AnimatePresence>
        {gameState.status === 'start' && (
          <motion.div 
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="absolute inset-0 flex flex-col items-center justify-center z-50 bg-[#050505ee] backdrop-blur-sm"
          >
            <motion.h1 
              initial={{ y: -50 }} animate={{ y: 0 }}
              className="text-8xl font-black tracking-tighter text-[#00F0FF] mb-2 italic uppercase"
              style={{ textShadow: '0 0 40px #00F0FF33' }}
            >
              Echo Clone
            </motion.h1>
            <p className="text-[#888] mb-12 max-w-md text-center font-bold tracking-widest uppercase text-xs">
              A Cyberpunk Roguelite where your past runs become your enemies.
            </p>
            
            <button 
              onClick={startGame}
              className="group relative px-16 py-5 bg-[#00F0FF] text-[#050505] font-black text-2xl hover:bg-white transition-all duration-300 italic tracking-tighter"
            >
              <div className="absolute -top-3 -left-3 w-6 h-6 border-t-4 border-l-4 border-[#FF00FF]" />
              <div className="absolute -bottom-3 -right-3 w-6 h-6 border-b-4 border-r-4 border-[#FF00FF]" />
              INITIATE SEQUENCE
            </button>

            <div className="mt-20 grid grid-cols-3 gap-12 opacity-30">
              <div className="flex flex-col items-center"><RotateCcw size={24} className="mb-2 text-[#00F0FF]"/><span className="text-[10px] font-bold tracking-widest">FAST REPLAY</span></div>
              <div className="flex flex-col items-center"><Brain size={24} className="mb-2 text-[#FF00FF]"/><span className="text-[10px] font-bold tracking-widest">AI LEARNING</span></div>
              <div className="flex flex-col items-center"><Target size={24} className="mb-2 text-[#00F0FF]"/><span className="text-[10px] font-bold tracking-widest">ADAPTIVE</span></div>
            </div>
          </motion.div>
        )}

        {gameState.status === 'analyzing' && (
          <motion.div 
            initial={{ opacity: 0 }} animate={{ opacity: 1 }}
            className="absolute inset-0 flex flex-col items-center justify-center z-50 bg-[#050505cc] backdrop-blur-md"
          >
            <div className="w-20 h-20 border-8 border-[#FF00FF] border-t-transparent rounded-full animate-spin mb-8 shadow-[0_0_20px_#FF00FF66]" />
            <h2 className="text-3xl font-black text-[#FF00FF] animate-pulse italic tracking-tighter uppercase">Analyzing Combat Data...</h2>
            <p className="text-[#666] mt-4 font-mono text-xs font-bold uppercase tracking-[0.3em]">Updating Echo Clone Core</p>
          </motion.div>
        )}

        {gameState.status === 'gameover' && (
          <motion.div 
            initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }}
            className="absolute inset-0 flex flex-col items-center justify-center z-50 bg-[#050505ee] p-4 backdrop-blur-sm"
          >
            <div className="max-w-3xl w-full border border-[#00F0FF]/30 p-12 bg-[#0a0a0a] relative">
              <div className="absolute top-0 left-0 w-8 h-8 border-t-4 border-l-4 border-[#FF00FF]" />
              
              <div className="flex justify-between items-start mb-12">
                <div>
                  <h2 className="text-6xl font-black text-[#FF4444] mb-2 tracking-tighter italic uppercase">Sequence Terminated</h2>
                  <p className="text-sm font-bold tracking-widest text-gray-500 uppercase">
                    Run ID: <span className="text-[#00F0FF]">RC-{(Math.random() * 1000).toFixed(0)}</span> | 
                    Final Score: <span className="text-white">{gameState.score}</span>
                  </p>
                </div>
                {gameState.lastRunAnalysis && (
                  <div className="text-right">
                    <span className="text-[10px] text-[#FF00FF] uppercase block mb-1 tracking-[0.3em] font-black">Meta Label</span>
                    <span className="text-3xl font-black italic text-white tracking-tighter uppercase">{gameState.lastRunAnalysis.personality}</span>
                  </div>
                )}
              </div>

              {gameState.lastRunAnalysis && (
                <motion.div 
                    initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}
                    className="bg-[#111] p-8 border border-[#00F0FF]/10 mb-12 relative overflow-hidden"
                >
                  <div className="absolute top-0 right-0 w-32 h-32 bg-[#FF00FF]/5 -mr-16 -mt-16 rounded-full blur-3xl" />
                  <div className="flex items-center gap-3 mb-6 text-[#00F0FF]">
                    <div className="bg-[#00F0FF] p-1"><Brain size={16} className="text-black" /></div>
                    <span className="text-xs font-black uppercase tracking-[0.3em]">Antigravity Intelligence Report</span>
                  </div>
                  <p className="text-[#e0e0e0] text-lg leading-relaxed italic mb-8 font-medium">
                    "{gameState.lastRunAnalysis.reasoning}"
                  </p>
                  
                  <div className="grid grid-cols-2 gap-8">
                     <div className="space-y-3">
                        <div className="flex justify-between text-xs uppercase font-black tracking-widest text-gray-400"><span>Aggression</span><span className="text-[#00F0FF]">{Math.round(gameState.lastRunAnalysis.traits.aggression * 100)}%</span></div>
                        <div className="h-2 bg-gray-900 border border-white/5"><div className="h-full bg-[#00F0FF] shadow-[0_0_10px_#00F0FF]" style={{ width: `${gameState.lastRunAnalysis.traits.aggression * 100}%` }}/></div>
                     </div>
                     <div className="space-y-3">
                        <div className="flex justify-between text-xs uppercase font-black tracking-widest text-gray-400"><span>Target Tracking</span><span className="text-[#FF00FF]">{Math.round(gameState.lastRunAnalysis.traits.accuracy * 100)}%</span></div>
                        <div className="h-2 bg-gray-900 border border-white/5"><div className="h-full bg-[#FF00FF] shadow-[0_0_10px_#FF00FF]" style={{ width: `${gameState.lastRunAnalysis.traits.accuracy * 100}%` }}/></div>
                     </div>
                  </div>
                </motion.div>
              )}

              <div className="flex gap-6">
                <button 
                  onClick={startGame}
                  className="flex-1 py-5 bg-[#00F0FF] text-[#050505] font-black uppercase tracking-widest hover:bg-white transition-all flex items-center justify-center gap-3 italic text-xl shadow-[0_10px_30px_#00F0FF33]"
                >
                  <RotateCcw size={24} />
                  Initiate Next Sequence
                </button>
              </div>
            </div>
            
            <div className="mt-12 text-[10px] text-[#444] uppercase tracking-[0.5em] font-black">
              Total Clones in Memory: {gameState.clones.length}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      {/* Background Ambience */}
      <div className="absolute inset-0 opacity-10 pointer-events-none">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_50%,#00F0FF11,transparent_70%)]" />
      </div>

      {/* TOP NAV / SYSTEM BAR */}
      <header className="flex justify-between items-center border-b border-[#00F0FF]/30 pb-4 mb-6 z-20">
        <div className="flex items-center gap-4">
          <div className="bg-[#00F0FF] text-[#050505] font-black px-4 py-1 text-2xl tracking-tighter uppercase italic">
            Echo Clone
          </div>
          <div className="flex flex-col">
            <span className="text-[10px] uppercase tracking-widest text-[#00F0FF] font-bold">System Status</span>
            <span className="text-sm font-mono opacity-70">ANALYSIS MODE // WAVE_{gameState.wave.toString().padStart(3, '0')}</span>
          </div>
        </div>
        <div className="flex gap-8 items-center">
          <div className="text-right">
            <span className="block text-[10px] uppercase text-gray-500 font-bold tracking-widest">Global Score</span>
            <span className="text-2xl font-black italic tracking-tighter text-white">{gameState.score.toLocaleString()}</span>
          </div>
          <div className="w-12 h-12 rounded-full border-2 border-[#FF00FF] flex items-center justify-center relative">
            <div className={`w-3 h-3 bg-[#FF00FF] rounded-full ${gameState.status === 'playing' ? 'animate-pulse' : ''}`}></div>
            <div className="absolute inset-0 border border-[#FF00FF]/20 rounded-full animate-ping" />
          </div>
        </div>
      </header>

      <div className="flex-1 grid grid-cols-12 gap-6 min-h-0">
        {/* LEFT PANEL: PLAYER STATS */}
        <aside className="col-span-3 flex flex-col gap-4 z-20">
          <div className="bg-[#111] border border-[#00F0FF]/20 p-4 relative overflow-hidden">
            <div className="absolute top-0 right-0 p-1 bg-[#00F0FF]/10 text-[9px] text-[#00F0FF] uppercase font-bold">Vital Signs</div>
            <div className="mb-4">
              <div className="flex justify-between text-[10px] mb-1 uppercase font-bold tracking-widest">
                <span>Core Integrity</span>
                <span className="text-[#00F0FF]">100%</span>
              </div>
              <div className="w-full h-2 bg-gray-800/50 rounded-full overflow-hidden">
                <div className="h-full bg-[#00F0FF] w-full shadow-[0_0_10px_#00F0FF]"></div>
              </div>
            </div>
            <div>
              <div className="flex justify-between text-[10px] mb-1 uppercase font-bold tracking-widest">
                <span>Shield Cap</span>
                <span className="text-[#FF00FF]">READY</span>
              </div>
              <div className="w-full h-2 bg-gray-800/50 rounded-full overflow-hidden">
                <div className="h-full bg-[#FF00FF] w-full opacity-50 shadow-[0_0_10px_#FF00FF]"></div>
              </div>
            </div>
          </div>

          <div className="bg-[#111] border border-[#00F0FF]/20 p-4 flex-1 overflow-y-auto">
            <h3 className="text-[11px] uppercase tracking-[0.2em] text-[#00F0FF] font-black mb-4 border-b border-[#00F0FF]/10 pb-2">Behavioral Index</h3>
            <div className="space-y-6">
              <div className="flex flex-col">
                <span className="text-[10px] text-gray-500 uppercase font-bold tracking-widest mb-1">Clone Density</span>
                <div className="flex gap-1 h-3">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <div key={i} className={`flex-1 ${i < gameState.clones.length ? 'bg-[#FF00FF] shadow-[0_0_8px_#FF00FFaa]' : 'bg-[#1a1a1a]'}`} />
                  ))}
                </div>
                <span className="text-[9px] text-gray-500 mt-1 uppercase">{gameState.clones.length} Active Echoes</span>
              </div>
              
              <div className="flex flex-col">
                <span className="text-[10px] text-gray-500 uppercase font-bold tracking-widest mb-1">Combat Stance</span>
                <span className="text-2xl font-black text-white italic tracking-tighter">AGGRESSIVE</span>
                <span className="text-[9px] text-[#00F0FF]/50 uppercase tracking-widest mt-1">Focus: Close Range</span>
              </div>

              <div className="flex flex-col">
                <span className="text-[10px] text-gray-500 uppercase font-bold tracking-widest mb-1">Movement Drift</span>
                <span className="text-2xl font-black text-white italic tracking-tighter">ERRATIC</span>
              </div>
            </div>
          </div>
        </aside>

        {/* CENTER: ARENA VISUALIZER */}
        <main className="col-span-6 bg-[#0a0a0a] border-2 border-[#00F0FF]/10 relative rounded-lg overflow-hidden group">
          <canvas 
            ref={canvasRef}
            width={window.innerWidth} // These will be updated by resize observer if needed, but for now enough
            height={window.innerHeight}
            className="w-full h-full cursor-crosshair z-0"
            id="game-canvas"
          />

          {/* Warning Overlay */}
          <div className="absolute bottom-4 left-4 flex gap-2 pointer-events-none">
            <motion.div 
               animate={{ opacity: [1, 0.5, 1] }}
               transition={{ duration: 1, repeat: Infinity }}
               className="px-2 py-1 bg-red-900/30 border border-red-500 text-red-500 text-[10px] font-bold uppercase tracking-tighter z-10"
            >
              Warning: Memory Corruption Threshold Reached
            </motion.div>
          </div>
        </main>

        {/* RIGHT PANEL: AI REASONING */}
        <aside className="col-span-3 flex flex-col gap-4 z-20">
          <div className="bg-[#00F0FF]/5 border border-[#00F0FF]/30 p-4 h-full flex flex-col">
            <h2 className="text-lg font-black italic uppercase tracking-tighter text-[#00F0FF] mb-4 flex items-center gap-2">
              <Brain size={18} />
              Antigravity Logic
            </h2>
            
            <div className="space-y-4 font-mono text-[11px] leading-relaxed overflow-y-auto pr-2 custom-scrollbar">
              {gameState.clones.length === 0 ? (
                <div className="text-gray-600 italic">Processing player telemetry... Waiting for run completion to initialize first Echo Clone.</div>
              ) : (
                <>
                  <div className="p-3 border-l-2 border-[#FF00FF] bg-[#FF00FF]/5 animate-in fade-in slide-in-from-right-4 duration-500">
                    <span className="text-[#FF00FF] uppercase block font-black mb-1 tracking-widest">Clone Adaptive Strategy</span>
                    "{gameState.clones[gameState.clones.length - 1].reasoning}"
                  </div>
                  <div className="p-3 border-l-2 border-[#00F0FF] bg-[#00F0FF]/5">
                    <span className="text-[#00F0FF] uppercase block font-black mb-1 tracking-widest">Active Adaptation</span>
                    "Calibrating next sequence to counteract identified {gameState.clones[gameState.clones.length - 1].personality} patterns."
                  </div>
                </>
              )}
            </div>

            <div className="mt-auto">
              <div className="bg-[#050505] p-3 border border-[#00F0FF]/20">
                <span className="block text-[9px] text-gray-500 uppercase font-bold tracking-[0.2em] mb-2">Current Meta Classification</span>
                <div className="text-xl font-black text-white italic tracking-tighter uppercase">
                  {gameState.clones.length > 0 ? gameState.clones[gameState.clones.length - 1].personality : "Initializing..."}
                </div>
              </div>
            </div>
          </div>
        </aside>
      </div>

      {/* FOOTER: CONTROLS & HUD */}
      <footer className="mt-6 grid grid-cols-12 gap-6 items-end z-20">
        <div className="col-span-3">
          <span className="text-[10px] text-gray-500 uppercase font-bold tracking-widest block mb-1">Active Pulse Ability</span>
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 bg-[#FF00FF] text-black flex items-center justify-center font-black text-xl italic shadow-[0_0_15px_#FF00FF66]">
              EMP
            </div>
            <div>
              <span className="block font-black text-sm uppercase italic">READY</span>
              <span className="block text-[10px] text-[#FF00FF] font-bold tracking-tighter uppercase">Press [SPACE] to disrupt</span>
            </div>
          </div>
        </div>
        
        <div className="col-span-6 flex flex-col items-center">
            <div className="text-[9px] text-gray-500 uppercase tracking-[0.5em] mb-2 font-black">Weapon Output Level: {gameState.weaponLevel}</div>
            <div className="flex gap-1">
                {Array.from({ length: 20 }).map((_, i) => {
                    const isActive = i < (gameState.weaponLevel * 2);
                    return <div key={i} className={`w-2 h-1 ${isActive ? 'bg-[#FFD700] shadow-[0_0_5px_#FFD70066]' : 'bg-white/10'}`} />
                })}
            </div>
        </div>

        <div className="col-span-3 text-right">
          <span className="text-[10px] text-gray-500 uppercase font-bold tracking-widest block mb-1">Sequence Adaptation</span>
          <span className="text-4xl font-black tracking-tighter italic text-white leading-none">
            {gameState.score > 0 ? (gameState.score / 1.5).toFixed(0) : "0000"}
          </span>
        </div>
      </footer>

    </div>
  );
}
