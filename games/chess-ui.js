(function () {
  'use strict';

  const $ = id => document.getElementById(id);
  const GLYPHS = {
    w: { k:'♚', q:'♛', r:'♜', b:'♝', n:'♞', p:'♟' },
    b: { k:'♚', q:'♛', r:'♜', b:'♝', n:'♞', p:'♟' }
  };
  const NAMES = { k:'Король', q:'Ферзь', r:'Ладья', b:'Слон', n:'Конь', p:'Пешка' };

  let state = null;
  let selected = null;
  let legalForSelected = [];
  let mode = 'pvp';
  let pendingPromo = null;
  let history = [];

  let botWorker = null;
  let botThinking = false;
  let onWinCallback = null;
  const PLAYER_COLOR = 'w';

  function sq(row, col) { return 'abcdefgh'[col] + (8 - row); }

  function describe(move, board) {
    if (move.castling === 'k') return '0-0';
    if (move.castling === 'q') return '0-0-0';
    const piece = board[move.from.row][move.from.col];
    let s = NAMES[piece.type] + ' ' + sq(move.from.row, move.from.col)
          + '→' + sq(move.to.row, move.to.col);
    if (move.promotion) s += '=' + move.promotion.toUpperCase();
    return s;
  }

  function buildBoard() {
    const b = $('chess-board');
    b.innerHTML = '';
    for (let r = 0; r < 8; r++)
      for (let c = 0; c < 8; c++) {
        const cell = document.createElement('div');
        cell.className = 'chess-cell ' + ((r + c) % 2 === 0 ? 'light' : 'dark');
        cell.dataset.row = r;
        cell.dataset.col = c;
        cell.addEventListener('click', () => onCell(r, c));
        b.appendChild(cell);
      }
  }

  function render() {
    if (!state) return;
    const cells = $('chess-board').children;
    const last = state.history[state.history.length - 1] || null;

    for (let r = 0; r < 8; r++)
      for (let c = 0; c < 8; c++) {
        const cell = cells[r * 8 + c];
        cell.className = 'chess-cell ' + ((r + c) % 2 === 0 ? 'light' : 'dark');
        cell.innerHTML = '';
        const p = state.board[r][c];
        if (p) {
          const sp = document.createElement('span');
          sp.className = 'chess-piece ' + (p.color === 'w' ? 'white' : 'black');
          sp.textContent = GLYPHS[p.color][p.type];
          cell.appendChild(sp);
        }
        if (last && last.from.row === r && last.from.col === c) cell.classList.add('last-from');
        if (last && last.to.row === r && last.to.col === c) cell.classList.add('last-to');
        if (selected && selected.row === r && selected.col === c) cell.classList.add('selected');
        if (legalForSelected.some(m => m.to.row === r && m.to.col === c))
          cell.classList.add(p ? 'legal-capture' : 'legal-move');
      }

    if (ChessLogic.isKingInCheck(state, state.turn)) {
      const k = ChessLogic.findKing(state, state.turn);
      if (k) cells[k.row * 8 + k.col].classList.add('in-check');
    }

    const st = ChessLogic.getStatus(state);
    const turnName = state.turn === 'w' ? 'Белые' : 'Чёрные';
    let text;
    if (st.state === 'checkmate') text = `Мат! Победили ${st.winner === 'w' ? 'белые' : 'чёрные'}.`;
    else if (st.state === 'stalemate') text = 'Пат! Ничья.';
    else if (st.state === 'draw-fifty') text = 'Ничья по правилу 50 ходов.';
    else if (st.state === 'check') text = `${turnName} под шахом`;
    else text = `Ход: ${turnName.toLowerCase()}`;

    const statusEl = $('chess-status');
    if (botThinking) {
      statusEl.textContent = 'Бот думает...';
      statusEl.classList.add('thinking');
    } else {
      statusEl.textContent = text;
      statusEl.classList.remove('thinking');
    }
    statusEl.classList.toggle('finished', ['checkmate','stalemate','draw-fifty'].includes(st.state));

    renderHistory();
    return st;
  }

  function renderHistory() {
    const ol = $('chess-history');
    ol.innerHTML = '';
    for (const h of history) {
      const li = document.createElement('li');
      li.textContent = (h.color === 'w' ? h.num + '. ' : '') + h.text;
      if (h.color === 'b') li.classList.add('black');
      ol.appendChild(li);
    }
    ol.scrollTop = ol.scrollHeight;
  }

  function onCell(row, col) {
    if (!state || botThinking) return;
    if (mode === 'pvb' && state.turn !== PLAYER_COLOR) return;

    const st = ChessLogic.getStatus(state);
    if (['checkmate','stalemate','draw-fifty'].includes(st.state)) return;
    if (pendingPromo) return;

    const piece = state.board[row][col];

    if (selected) {
      const options = legalForSelected.filter(m => m.to.row === row && m.to.col === col);
      if (options.length > 0) {
        if (options.some(m => m.promotion)) { openPromo(options); return; }
        commit(options[0]);
        return;
      }
      if (piece && piece.color === state.turn) { select(row, col); return; }
      selected = null; legalForSelected = []; render();
      return;
    }
    if (piece && piece.color === state.turn) select(row, col);
  }

  function select(row, col) {
    selected = { row, col };
    legalForSelected = ChessLogic.legalMovesFrom(state, row, col);
    render();
  }

  function openPromo(options) {
    pendingPromo = options;
    const box = $('chess-promotion-buttons');
    box.innerHTML = '';
    const color = state.turn;
    for (const t of ['q','r','b','n']) {
      const b = document.createElement('button');
      b.className = 'promotion-btn';
      b.textContent = GLYPHS[color][t];
      b.addEventListener('click', () => {
        $('chess-promotion').classList.add('hidden');
        const chosen = pendingPromo.find(m => m.promotion === t);
        pendingPromo = null;
        if (chosen) commit(chosen);
      });
      box.appendChild(b);
    }
    $('chess-promotion').classList.remove('hidden');
  }

  function commit(move) {
    const snapshot = state.board.map(r => r.map(p => p ? { ...p } : null));
    const text = describe(move, snapshot);
    const mover = state.turn;
    const res = ChessLogic.makeMove(state, move);
    if (!res.ok) return;
    const num = Math.ceil(state.history.length / 2);
    history.push({ text, color: mover, num });
    selected = null; legalForSelected = [];
    const st = render();
    
    if (['checkmate','stalemate','draw-fifty'].includes(st.state)) {
      endGame(st);
      return;
    }

    if (mode === 'pvb' && state.turn !== PLAYER_COLOR) {
      makeBotMove();
    }
  }

  function makeBotMove() {
    botThinking = true;
    render();
    
    const elo = parseInt($('elo-slider').value, 10);
    const stateCopy = JSON.parse(JSON.stringify(state));
    botWorker.postMessage({ state: stateCopy, elo });
  }

  function endGame(st) {
    const title = $('chess-end-title');
    const text = $('chess-end-text');
    if (st.state === 'checkmate') {
      title.textContent = 'Мат!';
      text.textContent = 'Победили ' + (st.winner === 'w' ? 'белые' : 'чёрные') + '.';
    } else if (st.state === 'stalemate') {
      title.textContent = 'Пат';
      text.textContent = 'Ничья — у соперника нет ходов.';
    } else {
      title.textContent = 'Ничья';
      text.textContent = '50 ходов без взятий и ходов пешками.';
    }
    $('chess-end').classList.remove('hidden');

    // Если в режиме с ботом победили белые (вы) — это победа
    if (mode === 'pvb' && st.state === 'checkmate' && st.winner === 'w') {
      if (onWinCallback) onWinCallback();
    }
  }

  function newGame() {
    state = ChessLogic.createInitialState();
    selected = null; legalForSelected = [];
    history = []; pendingPromo = null;
    botThinking = false;
    $('chess-end').classList.add('hidden');
    $('chess-promotion').classList.add('hidden');
    render();
    if (mode === 'pvb' && state.turn !== PLAYER_COLOR) {
      makeBotMove();
    }
  }

  function undo() {
    if (!state || state.history.length === 0 || botThinking) return;
    let target = state.history.length - 1;
    if (mode === 'pvb' && state.history.length >= 2 && state.turn === PLAYER_COLOR) {
      target -= 1;
    }
    const fresh = ChessLogic.createInitialState();
    for (let i = 0; i < target; i++) ChessLogic.makeMove(fresh, state.history[i]);
    state = fresh;
    history = history.slice(0, target);
    selected = null; legalForSelected = [];
    pendingPromo = null;
    $('chess-promotion').classList.add('hidden');
    $('chess-end').classList.add('hidden');
    render();
  }

  function setMode(next) {
    if (mode === next) return;
    mode = next;
    document.querySelectorAll('.chess-mode-switch button').forEach(b =>
      b.classList.toggle('active', b.dataset.mode === mode));
    
    const config = $('bot-config');
    if (mode === 'pvb') config.classList.remove('hidden');
    else config.classList.add('hidden');

    newGame();
  }

  function init() {
    document.querySelectorAll('.chess-mode-switch button').forEach(b =>
      b.addEventListener('click', () => setMode(b.dataset.mode)));
    
    $('elo-slider').addEventListener('input', (e) => {
      $('elo-value').textContent = e.target.value;
    });

    $('chess-new').addEventListener('click', newGame);
    $('chess-undo').addEventListener('click', undo);
    $('chess-end-new').addEventListener('click', () => {
      $('chess-end').classList.add('hidden');
      newGame();
    });

    botWorker = new Worker('chess-bot.js');
    botWorker.onmessage = (e) => {
      botThinking = false;
      if (e.data && e.data.move) {
        commit(e.data.move);
      } else {
        render();
      }
    };
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

  window.ChessGame = {
    start() { buildBoard(); newGame(); },
    setOnWin(cb) { onWinCallback = cb; }
  };
})();