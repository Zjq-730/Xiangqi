import { moveToChineseNotation } from './notation';
import type { PikafishAnalysis, PikafishOptions } from './pikafishClient';
import { type Board, type Move, type Side, oppositeSide } from './types';
import { applyMove, boardToFen, cloneBoard, getLegalMovesForSquare } from './xiangqi';

interface StockfishInstance {
  postMessage: (cmd: string) => void;
  addMessageListener: (cb: (line: string) => void) => void;
  removeMessageListener?: (cb: (line: string) => void) => void;
}

declare global {
  interface Window {
    Stockfish?: (config?: Record<string, unknown>) => Promise<StockfishInstance>;
  }
}

let enginePromise: Promise<StockfishInstance | null> | null = null;
let engineInstance: StockfishInstance | null = null;
let activeSearchCancel: (() => void) | null = null;

/** Parse Fairy-Stockfish 1-based Xiangqi UCI move (e.g. "b3e3", "b10c8", "a10a9") */
function parseFairyUciMove(board: Board, uci: string): Move | null {
  const m = /^([a-i])(10|[1-9])([a-i])(10|[1-9])$/.exec(uci.trim());
  if (!m) return null;
  const fromC = m[1].charCodeAt(0) - 97;
  const fromR = 10 - Number(m[2]);
  const toC = m[3].charCodeAt(0) - 97;
  const toR = 10 - Number(m[4]);
  const legal = getLegalMovesForSquare(board, fromR, fromC);
  return legal.find((lm) => lm.to.r === toR && lm.to.c === toC) ?? null;
}

function loadStockfishScript(): Promise<void> {
  if (typeof window.Stockfish === 'function') {
    return Promise.resolve();
  }
  return new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>('script[data-fairy-stockfish]');
    if (existing) {
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener('error', () => reject(new Error('WASM script failed')), { once: true });
      return;
    }
    const script = document.createElement('script');
    script.src = new URL('./wasm/stockfish.js', window.location.href).href;
    script.async = true;
    script.dataset.fairyStockfish = '1';
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Failed to load Fairy-Stockfish WASM script'));
    document.head.appendChild(script);
  });
}

async function initWasmEngine(): Promise<StockfishInstance | null> {
  if (engineInstance) return engineInstance;
  if (typeof window === 'undefined' || typeof SharedArrayBuffer === 'undefined') {
    return null;
  }

  try {
    await loadStockfishScript();
    if (typeof window.Stockfish !== 'function') return null;

    const wasmBase = new URL('./wasm/', window.location.href).href;
    const sf = await window.Stockfish({
      locateFile: (file: string) => `${wasmBase}${file}`,
    });

    await new Promise<void>((resolve, reject) => {
      const timeout = window.setTimeout(() => reject(new Error('WASM ready timeout')), 12000);
      const onMsg = (line: string) => {
        if (line === 'readyok') {
          window.clearTimeout(timeout);
          sf.removeMessageListener?.(onMsg);
          resolve();
        }
      };
      sf.addMessageListener(onMsg);
      sf.postMessage('uci');
      sf.postMessage('setoption name UCI_Variant value xiangqi');
      sf.postMessage('setoption name Threads value 1');
      sf.postMessage('isready');
    });

    engineInstance = sf;
    return sf;
  } catch {
    return null;
  }
}

export async function checkWasmEngineStatus(): Promise<boolean> {
  if (typeof window === 'undefined' || typeof SharedArrayBuffer === 'undefined') {
    return false;
  }
  if (!enginePromise) {
    enginePromise = initWasmEngine();
  }
  const inst = await enginePromise;
  return inst !== null;
}

export async function analyzeWithWasmEngine(
  board: Board,
  sideToMove: Side,
  options: PikafishOptions = {},
  signal?: AbortSignal
): Promise<PikafishAnalysis | null> {
  if (signal?.aborted) return null;
  if (!enginePromise) {
    enginePromise = initWasmEngine();
  }
  const sf = await enginePromise;
  if (!sf || signal?.aborted) return null;

  // Cancel any previous search
  if (activeSearchCancel) {
    activeSearchCancel();
    activeSearchCancel = null;
  }

  const skillLevel = options.skillLevel ?? 20;
  const movetime = options.movetime ?? 600;
  const maxPvPlies = options.maxPvPlies ?? 6;
  const fen = boardToFen(board, sideToMove);

  return new Promise<PikafishAnalysis | null>((resolve) => {
    let settled = false;
    let bestDepth = 0;
    let scoreCpSide = 0;
    let mateSide: number | null = null;
    let bestPvUci: string[] = [];

    const finish = (result: PikafishAnalysis | null) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(hardTimeout);
      sf.removeMessageListener?.(onMsg);
      signal?.removeEventListener('abort', onAbort);
      if (activeSearchCancel === cancelCurrent) {
        activeSearchCancel = null;
      }
      resolve(result);
    };

    const cancelCurrent = () => {
      try {
        sf.postMessage('stop');
      } catch {
        // ignore
      }
      finish(null);
    };
    activeSearchCancel = cancelCurrent;

    const onAbort = () => cancelCurrent();
    signal?.addEventListener('abort', onAbort, { once: true });

    const hardTimeout = window.setTimeout(() => {
      cancelCurrent();
    }, Math.max(4000, movetime + 3000));

    const onMsg = (line: string) => {
      if (settled) return;
      if (line.startsWith('info ')) {
        const depthM = /\bdepth (\d+)/.exec(line);
        if (depthM) {
          const d = Number(depthM[1]);
          if (d >= bestDepth) {
            bestDepth = d;
            const cpM = /\bscore cp (-?\d+)/.exec(line);
            const mateM = /\bscore mate (-?\d+)/.exec(line);
            if (cpM) {
              scoreCpSide = Number(cpM[1]);
              mateSide = null;
            } else if (mateM) {
              mateSide = Number(mateM[1]);
              scoreCpSide = mateSide > 0 ? 9999 : -9999;
            }
            const pvM = /\bpv (.+)$/.exec(line);
            if (pvM) {
              bestPvUci = pvM[1].trim().split(/\s+/);
            }
          }
        }
      } else if (line.startsWith('bestmove ')) {
        const parts = line.trim().split(/\s+/);
        const uciBest = parts[1];
        if (!uciBest || uciBest === '(none)') {
          finish(null);
          return;
        }
        const bestMove = parseFairyUciMove(board, uciBest);
        if (!bestMove) {
          finish(null);
          return;
        }
        const bestNotation = moveToChineseNotation(board, bestMove);

        // Convert PV to Chinese notation
        const futureLine: { side: Side; notation: string }[] = [];
        let simBoard = cloneBoard(board);
        let simSide = sideToMove;
        const pvList = bestPvUci.length > 0 ? bestPvUci : [uciBest];
        for (let i = 0; i < Math.min(maxPvPlies, pvList.length); i++) {
          const mv = parseFairyUciMove(simBoard, pvList[i]);
          if (!mv) break;
          futureLine.push({
            side: simSide,
            notation: moveToChineseNotation(simBoard, mv),
          });
          simBoard = applyMove(simBoard, mv);
          simSide = oppositeSide(simSide);
        }

        // Normalize scoreCp to Red's perspective
        const redScoreCp = sideToMove === 'red' ? scoreCpSide : -scoreCpSide;
        const redMate = mateSide === null ? null : sideToMove === 'red' ? mateSide : -mateSide;

        finish({
          bestMove,
          bestNotation,
          futureLine,
          scoreCp: redScoreCp,
          mate: redMate,
          depth: bestDepth,
          engine: 'pikafish',
        });
      }
    };

    sf.addMessageListener(onMsg);
    sf.postMessage(`setoption name Skill Level value ${skillLevel}`);
    sf.postMessage(`position fen ${fen}`);
    sf.postMessage(`go movetime ${movetime}`);
  });
}
