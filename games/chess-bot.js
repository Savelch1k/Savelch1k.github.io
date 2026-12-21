self.importScripts('chess.js');

const PIECE_VALUES = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 20000 };

// Таблицы позиционной оценки (Piece-Square Tables)
const PAWN_PST = [
   0,  0,  0,  0,  0,  0,  0,  0,
  50, 50, 50, 50, 50, 50, 50, 50,
  10, 10, 20, 30, 30, 20, 10, 10,
   5,  5, 10, 25, 25, 10,  5,  5,
   0,  0,  0, 20, 20,  0,  0,  0,
   5, -5,-10,  0,  0,-10, -5,  5,
   5, 10, 10,-20,-20, 10, 10,  5,
   0,  0,  0,  0,  0,  0,  0,  0
];
const KNIGHT_PST = [
  -50,-40,-30,-30,-30,-30,-40,-50,
  -40,-20,  0,  0,  0,  0,-20,-40,
  -30,  0, 10, 15, 15, 10,  0,-30,
  -30,  5, 15, 20, 20, 15,  5,-30,
  -30,  0, 15, 20, 20, 15,  0,-30,
  -30,  5, 10, 15, 15, 10,  5,-30,
  -40,-20,  0,  5,  5,  0,-20,-40,
  -50,-40,-30,-30,-30,-30,-40,-50
];
const BISHOP_PST = [
  -20,-10,-10,-10,-10,-10,-10,-20,
  -10,  0,  0,  0,  0,  0,  0,-10,
  -10,  0,  5, 10, 10,  5,  0,-10,
  -10,  5,  5, 10, 10,  5,  5,-10,
  -10,  0, 10, 10, 10, 10,  0,-10,
  -10, 10, 10, 10, 10, 10, 10,-10,
  -10,  5,  0,  0,  0,  0,  5,-10,
  -20,-10,-10,-10,-10,-10,-10,-20
];
const ROOK_PST = [
   0,  0,  0,  0,  0,  0,  0,  0,
   5, 10, 10, 10, 10, 10, 10,  5,
  -5,  0,  0,  0,  0,  0,  0, -5,
  -5,  0,  0,  0,  0,  0,  0, -5,
  -5,  0,  0,  0,  0,  0,  0, -5,
  -5,  0,  0,  0,  0,  0,  0, -5,
  -5,  0,  0,  0,  0,  0,  0, -5,
   0,  0,  0,  5,  5,  0,  0,  0
];
const QUEEN_PST = [
  -20,-10,-10, -5, -5,-10,-10,-20,
  -10,  0,  0,  0,  0,  0,  0,-10,
  -10,  0,  5,  5,  5,  5,  0,-10,
   -5,  0,  5,  5,  5,  5,  0, -5,
    0,  0,  5,  5,  5,  5,  0, -5,
  -10,  5,  5,  5,  5,  5,  0,-10,
  -10,  0,  5,  0,  0,  0,  0,-10,
  -20,-10,-10, -5, -5,-10,-10,-20
];
const KING_PST = [
  -30,-40,-40,-50,-50,-40,-40,-30,
  -30,-40,-40,-50,-50,-40,-40,-30,
  -30,-40,-40,-50,-50,-40,-40,-30,
  -30,-40,-40,-50,-50,-40,-40,-30,
  -20,-30,-30,-40,-40,-30,-30,-20,
  -10,-20,-20,-20,-20,-20,-20,-10,
   20, 20,  0,  0,  0,  0, 20, 20,
   20, 30, 10,  0,  0, 10, 30, 20
];

const PST = { p: PAWN_PST, n: KNIGHT_PST, b: BISHOP_PST, r: ROOK_PST, q: QUEEN_PST, k: KING_PST };
const PST_BLACK = {};
for (const t in PST) PST_BLACK[t] = PST[t].slice().reverse();

function evaluate(state) {
  let score = 0;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = state.board[r][c];
      if (p) {
        const idx = r * 8 + c;
        const val = PIECE_VALUES[p.type] + (p.color === 'w' ? PST[p.type][idx] : PST_BLACK[p.type][idx]);
        score += p.color === 'w' ? val : -val;
      }
    }
  }
  return state.turn === 'w' ? score : -score;
}

function scoreMove(move, state) {
  let score = 0;
  const victim = state.board[move.to.row][move.to.col];
  const attacker = state.board[move.from.row][move.from.col];
  if (victim) score += 10 * PIECE_VALUES[victim.type] - PIECE_VALUES[attacker.type];
  else if (move.enPassant) score += 10 * PIECE_VALUES.p - PIECE_VALUES.p;
  if (move.promotion) score += PIECE_VALUES[move.promotion];
  return score;
}

function quiesce(state, alpha, beta) {
  const standPat = evaluate(state);
  if (standPat >= beta) return beta;
  if (standPat > alpha) alpha = standPat;

  const moves = ChessLogic.allLegalMoves(state).filter(m => state.board[m.to.row][m.to.col] || m.enPassant || m.promotion);
  moves.forEach(m => m._score = scoreMove(m, state));
  moves.sort((a, b) => b._score - a._score);

  for (const m of moves) {
    const nextState = ChessLogic.cloneState(state);
    ChessLogic.applyMove(nextState, m);
    const val = -quiesce(nextState, -beta, -alpha);
    if (val >= beta) return beta;
    if (val > alpha) alpha = val;
  }
  return alpha;
}

let searchStartTime = 0;
let timeLimit = 1000;

function alphabeta(state, depth, alpha, beta) {
  if (Date.now() - searchStartTime > timeLimit) throw new Error('timeout');
  if (depth === 0) return quiesce(state, alpha, beta);

  const moves = ChessLogic.allLegalMoves(state);
  if (moves.length === 0) {
    if (ChessLogic.isKingInCheck(state, state.turn)) return -99999 - depth;
    return 0;
  }

  moves.forEach(m => m._score = scoreMove(m, state));
  moves.sort((a, b) => b._score - a._score);

  for (const m of moves) {
    const nextState = ChessLogic.cloneState(state);
    ChessLogic.applyMove(nextState, m);
    const val = -alphabeta(nextState, depth - 1, -beta, -alpha);
    if (val >= beta) return beta;
    if (val > alpha) alpha = val;
  }
  return alpha;
}

self.onmessage = function(e) {
  const { state, elo } = e.data;
  const moves = ChessLogic.allLegalMoves(state);
  if (moves.length === 0) { self.postMessage(null); return; }

  if (elo <= 600 && Math.random() < 0.2) {
    self.postMessage({ move: moves[Math.floor(Math.random() * moves.length)] });
    return;
  }

  let maxDepth = 1;
  let noise = 0;

  if (elo > 600) maxDepth = 2;
  if (elo > 1000) maxDepth = 2;
  if (elo > 1400) maxDepth = 3;
  if (elo > 1800) maxDepth = 3;
  if (elo > 2200) maxDepth = 4;

  if (elo <= 1000) noise = 100;
  else if (elo <= 1400) noise = 40;
  else if (elo <= 1800) noise = 10;

  timeLimit = 500 + (elo / 2500) * 2500;
  searchStartTime = Date.now();
  
  let bestMove = moves[0];

  try {
    for (let d = 1; d <= maxDepth; d++) {
      const evaluated = moves.map(m => {
        const nextState = ChessLogic.cloneState(state);
        ChessLogic.applyMove(nextState, m);
        let val = -alphabeta(nextState, d - 1, -Infinity, Infinity);
        if (noise > 0) val += (Math.random() * noise * 2) - noise;
        return { move: m, val };
      });

      evaluated.sort((a, b) => b.val - a.val);
      bestMove = evaluated[0].move;
      if (evaluated[0].val > 90000) break;
    }
  } catch (err) {
    // Если вышло время, используем лучший ход из предыдущей итерации
  }

  self.postMessage({ move: bestMove });
};