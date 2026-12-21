(function (global) {
  'use strict';

  function createInitialState() {
    const board = Array.from({ length: 8 }, () => Array(8).fill(null));
    const back = ['r','n','b','q','k','b','n','r'];
    for (let i = 0; i < 8; i++) {
      board[0][i] = { type: back[i], color: 'b' };
      board[1][i] = { type: 'p', color: 'b' };
      board[6][i] = { type: 'p', color: 'w' };
      board[7][i] = { type: back[i], color: 'w' };
    }
    return {
      board,
      turn: 'w',
      castling: { wk: true, wq: true, bk: true, bq: true },
      enPassant: null,
      halfmove: 0,
      fullmove: 1,
      history: []
    };
  }

  function inBounds(r, c) { return r >= 0 && r < 8 && c >= 0 && c < 8; }

  function cloneState(s) {
    return {
      board: s.board.map(row => row.map(p => p ? { type: p.type, color: p.color } : null)),
      turn: s.turn,
      castling: { ...s.castling },
      enPassant: s.enPassant ? { ...s.enPassant } : null,
      halfmove: s.halfmove,
      fullmove: s.fullmove,
      history: s.history.slice()
    };
  }

  function findKing(state, color) {
    for (let r = 0; r < 8; r++)
      for (let c = 0; c < 8; c++) {
        const p = state.board[r][c];
        if (p && p.type === 'k' && p.color === color) return { row: r, col: c };
      }
    return null;
  }

  function isSquareAttacked(state, row, col, byColor) {
    const pawnDir = byColor === 'w' ? 1 : -1;
    for (const dc of [-1, 1]) {
      const pr = row + pawnDir, pc = col + dc;
      if (inBounds(pr, pc)) {
        const p = state.board[pr][pc];
        if (p && p.type === 'p' && p.color === byColor) return true;
      }
    }
    for (const [dr, dc] of [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]]) {
      const nr = row + dr, nc = col + dc;
      if (!inBounds(nr, nc)) continue;
      const p = state.board[nr][nc];
      if (p && p.type === 'n' && p.color === byColor) return true;
    }
    for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
      if (dr === 0 && dc === 0) continue;
      const nr = row + dr, nc = col + dc;
      if (!inBounds(nr, nc)) continue;
      const p = state.board[nr][nc];
      if (p && p.type === 'k' && p.color === byColor) return true;
    }
    for (const [dr, dc] of [[-1,0],[1,0],[0,-1],[0,1],[-1,-1],[-1,1],[1,-1],[1,1]]) {
      const diagonal = dr !== 0 && dc !== 0;
      let nr = row + dr, nc = col + dc;
      while (inBounds(nr, nc)) {
        const p = state.board[nr][nc];
        if (p) {
          if (p.color === byColor) {
            if (p.type === 'q') return true;
            if (!diagonal && p.type === 'r') return true;
            if (diagonal && p.type === 'b') return true;
          }
          break;
        }
        nr += dr; nc += dc;
      }
    }
    return false;
  }

  function isKingInCheck(state, color) {
    const k = findKing(state, color);
    if (!k) return false;
    return isSquareAttacked(state, k.row, k.col, color === 'w' ? 'b' : 'w');
  }

  function piecePseudoMoves(state, row, col) {
    const piece = state.board[row][col];
    if (!piece) return [];
    const moves = [];
    const color = piece.color;
    const enemy = color === 'w' ? 'b' : 'w';

    const tryAdd = (nr, nc) => {
      if (!inBounds(nr, nc)) return false;
      const target = state.board[nr][nc];
      if (target && target.color === color) return false;
      moves.push({ from: { row, col }, to: { row: nr, col: nc } });
      return !target;
    };

    if (piece.type === 'p') {
      const dir = color === 'w' ? -1 : 1;
      const startRow = color === 'w' ? 6 : 1;
      const promoRow = color === 'w' ? 0 : 7;
      const fr = row + dir;
      if (inBounds(fr, col) && !state.board[fr][col]) {
        if (fr === promoRow) {
          for (const pr of ['q','r','b','n'])
            moves.push({ from: {row,col}, to: {row:fr,col}, promotion: pr });
        } else {
          moves.push({ from: {row,col}, to: {row:fr,col} });
          if (row === startRow) {
            const fr2 = row + dir * 2;
            if (!state.board[fr2][col]) moves.push({ from: {row,col}, to: {row:fr2,col} });
          }
        }
      }
      for (const dc of [-1, 1]) {
        const nc = col + dc;
        if (!inBounds(fr, nc)) continue;
        const target = state.board[fr][nc];
        if (target && target.color === enemy) {
          if (fr === promoRow) {
            for (const pr of ['q','r','b','n'])
              moves.push({ from: {row,col}, to: {row:fr,col:nc}, promotion: pr });
          } else {
            moves.push({ from: {row,col}, to: {row:fr,col:nc} });
          }
        }
        if (state.enPassant && state.enPassant.row === fr && state.enPassant.col === nc) {
          moves.push({ from: {row,col}, to: {row:fr,col:nc}, enPassant: true });
        }
      }
    } else if (piece.type === 'n') {
      for (const [dr, dc] of [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]])
        tryAdd(row+dr, col+dc);
    } else if (piece.type === 'k') {
      for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
        if (dr === 0 && dc === 0) continue;
        tryAdd(row+dr, col+dc);
      }
      const homeRow = color === 'w' ? 7 : 0;
      if (row === homeRow && col === 4) {
        const ks = color === 'w' ? state.castling.wk : state.castling.bk;
        const qs = color === 'w' ? state.castling.wq : state.castling.bq;
        const opp = color === 'w' ? 'b' : 'w';
        if (ks && !state.board[homeRow][5] && !state.board[homeRow][6]) {
          const rook = state.board[homeRow][7];
          if (rook && rook.type === 'r' && rook.color === color &&
              !isSquareAttacked(state, homeRow, 4, opp) &&
              !isSquareAttacked(state, homeRow, 5, opp) &&
              !isSquareAttacked(state, homeRow, 6, opp)) {
            moves.push({ from: {row, col}, to: {row: homeRow, col: 6}, castling: 'k' });
          }
        }
        if (qs && !state.board[homeRow][3] && !state.board[homeRow][2] && !state.board[homeRow][1]) {
          const rook = state.board[homeRow][0];
          if (rook && rook.type === 'r' && rook.color === color &&
              !isSquareAttacked(state, homeRow, 4, opp) &&
              !isSquareAttacked(state, homeRow, 3, opp) &&
              !isSquareAttacked(state, homeRow, 2, opp)) {
            moves.push({ from: {row, col}, to: {row: homeRow, col: 2}, castling: 'q' });
          }
        }
      }
    } else {
      const dirs = [];
      if (piece.type === 'r' || piece.type === 'q') dirs.push([-1,0],[1,0],[0,-1],[0,1]);
      if (piece.type === 'b' || piece.type === 'q') dirs.push([-1,-1],[-1,1],[1,-1],[1,1]);
      for (const [dr, dc] of dirs) {
        let nr = row + dr, nc = col + dc;
        while (tryAdd(nr, nc)) { nr += dr; nc += dc; }
      }
    }
    return moves;
  }

  function applyMove(state, move) {
    const { from, to, promotion, enPassant, castling } = move;
    const piece = state.board[from.row][from.col];
    const wasCapture = !!state.board[to.row][to.col] || !!enPassant;

    state.board[from.row][from.col] = null;

    if (enPassant) {
      const dir = piece.color === 'w' ? 1 : -1;
      state.board[to.row + dir][to.col] = null;
    }
    if (castling === 'k') {
      state.board[from.row][5] = state.board[from.row][7];
      state.board[from.row][7] = null;
    } else if (castling === 'q') {
      state.board[from.row][3] = state.board[from.row][0];
      state.board[from.row][0] = null;
    }

    state.board[to.row][to.col] = promotion
      ? { type: promotion, color: piece.color }
      : piece;

    state.enPassant = null;
    if (piece.type === 'p' && Math.abs(to.row - from.row) === 2) {
      state.enPassant = { row: (from.row + to.row) / 2, col: from.col };
    }

    const upd = (r, c) => {
      if (r === 7 && c === 0) state.castling.wq = false;
      if (r === 7 && c === 7) state.castling.wk = false;
      if (r === 0 && c === 0) state.castling.bq = false;
      if (r === 0 && c === 7) state.castling.bk = false;
      if (r === 7 && c === 4) { state.castling.wk = false; state.castling.wq = false; }
      if (r === 0 && c === 4) { state.castling.bk = false; state.castling.bq = false; }
    };
    upd(from.row, from.col);
    upd(to.row, to.col);

    if (piece.type === 'p' || wasCapture) state.halfmove = 0;
    else state.halfmove++;

    if (state.turn === 'b') state.fullmove++;
    state.turn = state.turn === 'w' ? 'b' : 'w';
  }

  function legalMovesFrom(state, row, col) {
    const piece = state.board[row][col];
    if (!piece || piece.color !== state.turn) return [];
    const out = [];
    for (const m of piecePseudoMoves(state, row, col)) {
      const test = cloneState(state);
      applyMove(test, m);
      if (!isKingInCheck(test, piece.color)) out.push(m);
    }
    return out;
  }

  function allLegalMoves(state, color = state.turn) {
    const out = [];
    for (let r = 0; r < 8; r++)
      for (let c = 0; c < 8; c++) {
        const p = state.board[r][c];
        if (p && p.color === color) {
          for (const m of piecePseudoMoves(state, r, c)) {
            const test = cloneState(state);
            applyMove(test, m);
            if (!isKingInCheck(test, color)) out.push(m);
          }
        }
      }
    return out;
  }

  function makeMove(state, move) {
    const legal = legalMovesFrom(state, move.from.row, move.from.col);
    const found = legal.find(m =>
      m.to.row === move.to.row && m.to.col === move.to.col &&
      (m.promotion === move.promotion || (!m.promotion && !move.promotion))
    );
    if (!found) return { ok: false, error: 'Нелегальный ход' };
    applyMove(state, found);
    state.history.push(found);
    return { ok: true, move: found, status: getStatus(state) };
  }

  function getStatus(state) {
    const inCheck = isKingInCheck(state, state.turn);
    const moves = allLegalMoves(state, state.turn);
    if (moves.length === 0) {
      if (inCheck) return { state: 'checkmate', winner: state.turn === 'w' ? 'b' : 'w' };
      return { state: 'stalemate' };
    }
    if (state.halfmove >= 100) return { state: 'draw-fifty' };
    return { state: inCheck ? 'check' : 'normal' };
  }

    const api = {
    createInitialState, cloneState, findKing, isKingInCheck,
    legalMovesFrom, allLegalMoves, makeMove, getStatus, inBounds,
    applyMove
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof self !== 'undefined') self.ChessLogic = api;
})(typeof self !== 'undefined' ? self : null);