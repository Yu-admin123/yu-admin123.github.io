/* ============================================================
   Sudoku 数独游戏（自包含，纯离线）
   - 唯一解自动生成（简单/中等/困难）
   - 选择题干数字（笔记）、提示、擦除、计时、最佳记录
   - 键盘 1~9 / 方向键 + 数字键盘 + 触屏
   ============================================================ */
(function () {
    var N = 9, BOX = 3;
    var diffMap = { easy: 36, medium: 48, hard: 56 };  // 空格数
    var curDiff = 'easy';
    var bestKey = 'toolbox-sudoku-best-';

    var board = [];     // board[r][c] = 数字 或 0
    var solution = [];
    var given = [];     // boolean
    var notes = [];     // notes[r][c] = Set 或 null
    var selR = -1, selC = -1;
    var noteMode = false;
    var errors = 0;
    var won = false;
    var timer = null, seconds = 0;

    var boardEl = document.getElementById('skBoard');
    var timeEl = document.getElementById('skTime');
    var bestEl = document.getElementById('skBest');
    var errEl = document.getElementById('skErrors');
    var overlayEl = document.getElementById('skOverlay');
    var overlaySub = document.getElementById('skOverlaySub');
    var numpadEl = document.getElementById('skNumpad');

    /* ===== 工具：随机 ===== */
    function shuffle(a) {
        for (var i = a.length - 1; i > 0; i--) {
            var j = Math.floor(Math.random() * (i + 1));
            var t = a[i]; a[i] = a[j]; a[j] = t;
        }
        return a;
    }

    /* ===== 生成一个已解网格 ===== */
    function randomSolved() {
        var base = [
            [1,2,3,4,5,6,7,8,9],
            [4,5,6,7,8,9,1,2,3],
            [7,8,9,1,2,3,4,5,6],
            [2,3,1,5,6,4,8,9,7],
            [5,6,4,8,9,7,2,3,1],
            [8,9,7,2,3,1,5,6,4],
            [3,1,2,6,4,5,9,7,8],
            [6,4,5,9,7,8,3,1,2],
            [9,7,8,3,1,2,6,4,5]
        ];
        // 数字重映射
        var digit = shuffle([1,2,3,4,5,6,7,8,9]);
        var map = {};
        for (var d = 1; d <= 9; d++) map[d] = digit[d - 1];
        var g = base.map(function (row) { return row.map(function (v) { return map[v]; }); });

        // 打乱：宫带顺序、宫内行顺序、宫列栈顺序、宫内列顺序
        function swapRows(a, r1, r2) { var t = a[r1]; a[r1] = a[r2]; a[r2] = t; }
        var bandOrder = shuffle([0,1,2]);
        var newRows = [];
        bandOrder.forEach(function (b) {
            var rows = [b*3, b*3+1, b*3+2];
            shuffle(rows).forEach(function (r) { newRows.push(g[r].slice()); });
        });
        g = newRows;
        // 列重排
        var newGrid = g.map(function () { return new Array(N).fill(0); });
        var stackOrder = shuffle([0,1,2]);
        stackOrder.forEach(function (s) {
            var cols = [s*3, s*3+1, s*3+2];
            shuffle(cols).forEach(function (c, idx) {
                for (var r = 0; r < N; r++) newGrid[r][s*3+idx] = g[r][c];
            });
        });
        return newGrid;
    }

    /* ===== 回溯求解：统计解数量（到 limit 即停） ===== */
    function countSolutions(grid, limit) {
        var count = 0;
        function ok(r, c, v) {
            for (var k = 0; k < N; k++) {
                if (grid[r][k] === v) return false;
                if (grid[k][c] === v) return false;
            }
            var br = Math.floor(r / BOX) * BOX, bc = Math.floor(c / BOX) * BOX;
            for (var i = 0; i < BOX; i++)
                for (var j = 0; j < BOX; j++)
                    if (grid[br + i][bc + j] === v) return false;
            return true;
        }
        function solve() {
            for (var r = 0; r < N; r++)
                for (var c = 0; c < N; c++)
                    if (grid[r][c] === 0) {
                        for (var v = 1; v <= 9; v++) {
                            if (ok(r, c, v)) {
                                grid[r][c] = v;
                                solve();
                                grid[r][c] = 0;
                                if (count >= limit) return;
                            }
                        }
                        return;
                    }
            count++;
        }
        solve();
        return count;
    }

    // 深拷贝
    function clone(g) { return g.map(function (r) { return r.slice(); }); }

    /* ===== 生成唯一解题目 ===== */
    function generate(diff) {
        var target = diffMap[diff] || 40;
        solution = randomSolved();
        var puzzle = clone(solution);
        given = puzzle.map(function () { return new Array(N).fill(true); });

        var cells = [];
        for (var r = 0; r < N; r++) for (var c = 0; c < N; c++) cells.push([r, c]);
        shuffle(cells);

        var removed = 0;
        for (var i = 0; i < cells.length && removed < target; i++) {
            var rc = cells[i][0], cc = cells[i][1];
            var backup = puzzle[rc][cc];
            puzzle[rc][cc] = 0;
            var test = clone(puzzle);
            if (countSolutions(test, 2) === 1) {
                given[rc][cc] = false;
                removed++;
            } else {
                puzzle[rc][cc] = backup;   // 还原
            }
        }
        return puzzle;
    }

    /* ===== 冲突检测 ===== */
    function conflicts(r, c, v) {
        var res = { row: false, col: false, box: false, list: [] };
        for (var k = 0; k < N; k++) {
            if (k !== c && board[r][k] === v) { res.row = true; res.list.push([r, k]); }
            if (k !== r && board[k][c] === v) { res.col = true; res.list.push([k, c]); }
        }
        var br = Math.floor(r / BOX) * BOX, bc = Math.floor(c / BOX) * BOX;
        for (var i = 0; i < BOX; i++)
            for (var j = 0; j < BOX; j++) {
                var rr = br + i, cc = bc + j;
                if ((rr !== r || cc !== c) && board[rr][cc] === v) { res.box = true; res.list.push([rr, cc]); }
            }
        return res;
    }

    function isWon() {
        for (var r = 0; r < N; r++)
            for (var c = 0; c < N; c++)
                if (board[r][c] !== solution[r][c]) return false;
        return true;
    }

    /* ===== 渲染 ===== */
    function render() {
        boardEl.innerHTML = '';
        for (var r = 0; r < N; r++) {
            for (var c = 0; c < N; c++) {
                var cell = document.createElement('div');
                cell.className = 'sk-cell';
                if (c === 2 || c === 5) cell.classList.add('br');
                if (r === 2 || r === 5) cell.classList.add('bb');
                cell.dataset.r = r; cell.dataset.c = c;
                var v = board[r][c];
                if (v) {
                    cell.textContent = v;
                    if (!given[r][c]) cell.classList.add('edit');
                    else cell.classList.add('given');
                    // 冲突标记
                    var bad = conflictCell(r, c, v);
                    if (bad) cell.classList.add('err');
                } else if (notes[r][c]) {
                    var p = document.createElement('div');
                    p.className = 'sk-pencil';
                    for (var d = 1; d <= 9; d++) {
                        var s = document.createElement('span');
                        s.textContent = notes[r][c].indexOf(d) !== -1 ? d : '';
                        p.appendChild(s);
                    }
                    cell.appendChild(p);
                }
                // 高亮
                if (r === selR && c === selC) cell.classList.add('sel');
                else if (selR >= 0 && (r === selR || c === selC || (Math.floor(r/3) === Math.floor(selR/3) && Math.floor(c/3) === Math.floor(selC/3)))) {
                    cell.classList.add('same');
                }
                cell.addEventListener('click', function () { select(+this.dataset.r, +this.dataset.c); });
                boardEl.appendChild(cell);
            }
        }
        errEl.textContent = errors;
        bestEl.textContent = fmt(bestTime(curDiff));
    }

    function conflictCell(r, c, v) {
        // 与同值非给定格子或自身冲突：已有数字时检查行列宫冲突
        for (var k = 0; k < N; k++) {
            if (k !== c && board[r][k] === v) return true;
            if (k !== r && board[k][c] === v) return true;
        }
        var br = Math.floor(r / 3) * 3, bc = Math.floor(c / 3) * 3;
        for (var i = 0; i < 3; i++) for (var j = 0; j < 3; j++) {
            var rr = br + i, cc = bc + j;
            if ((rr !== r || cc !== c) && board[rr][cc] === v) return true;
        }
        return false;
    }

    function select(r, c) {
        selR = r; selC = c;
        render();
    }

    function fmt(sec) {
        if (sec == null) return '--';
        var m = Math.floor(sec / 60), s = sec % 60;
        return (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s;
    }

    function bestTime(diff) {
        try { var v = localStorage.getItem(bestKey + diff); return v ? parseInt(v, 10) : null; } catch (e) { return null; }
    }
    function saveBest(diff, sec) {
        var cur = bestTime(diff);
        if (cur == null || sec < cur) { try { localStorage.setItem(bestKey + diff, String(sec)); } catch (e) {} }
    }

    /* ===== 输入 ===== */
    function enterNumber(v) {
        if (selR < 0 || won) return;
        var r = selR, c = selC;
        if (given[r][c]) return;
        if (noteMode) {
            notes[r][c] = notes[r][c] || [];
            var idx = notes[r][c].indexOf(v);
            if (idx !== -1) notes[r][c].splice(idx, 1);
            else { if (!notes[r][c].length) notes[r][c] = [v]; else notes[r][c].push(v); }
            if (!notes[r][c].length) notes[r][c] = null;
            board[r][c] = 0;
        } else {
            notes[r][c] = null;
            board[r][c] = v;
            if (v !== solution[r][c]) errors++;
        }
        render();
        checkWon();
    }

    function eraseCell() {
        if (selR < 0 || won) return;
        if (given[selR][selC]) return;
        board[selR][selC] = 0;
        notes[selR][selC] = null;
        render();
    }

    function hintCell() {
        if (selR < 0 || won) return;
        if (given[selR][selC]) return;
        board[selR][selC] = solution[selR][selC];
        notes[selR][selC] = null;
        render();
        checkWon();
    }

    function checkWon() {
        if (won) return;
        if (isWon()) {
            won = true;
            stopTimer();
            saveBest(curDiff, seconds);
            bestEl.textContent = fmt(bestTime(curDiff));
            overlaySub.textContent = fmt(seconds) + ' · ' + errors + ' ' + (window.I18N ? window.I18N.t('sk.hud.error') : '错误');
            boardEl.classList.add('sk-win');
            overlayEl.classList.add('show');
        }
    }

    function newGame(diff) {
        curDiff = diff;
        board = generate(diff);
        notes = board.map(function () { return new Array(N).fill(null); });
        selR = 0; selC = 0;
        errors = 0; won = false;
        seconds = 0; stopTimer();
        timeEl.textContent = '00:00';
        startTimer();
        boardEl.classList.remove('sk-win');
        overlayEl.classList.remove('show');
        // 难度按钮高亮
        document.querySelectorAll('#skDiff .btn').forEach(function (b) { b.classList.toggle('active', b.dataset.diff === diff); });
        render();
    }

    /* ===== 计时 ===== */
    function startTimer() { if (timer) return; timer = setInterval(tick, 1000); }
    function stopTimer() { if (timer) { clearInterval(timer); timer = null; } }
    function tick() {
        if (won) return;
        seconds++;
        timeEl.textContent = fmt(seconds);
    }

    /* ===== 事件绑定 ===== */
    // 难度
    document.querySelectorAll('#skDiff .btn').forEach(function (b) {
        b.addEventListener('click', function () { if (curDiff !== b.dataset.diff) newGame(b.dataset.diff); });
    });
    // 工具按钮
    document.getElementById('skErase').addEventListener('click', eraseCell);
    document.getElementById('skNote').addEventListener('click', function () {
        noteMode = !noteMode;
        this.classList.toggle('active', noteMode);
    });
    document.getElementById('skHint').addEventListener('click', hintCell);
    document.getElementById('skNew').addEventListener('click', function () { newGame(curDiff); });
    document.getElementById('skAgain').addEventListener('click', function () { newGame(curDiff); });

    // 数字键盘
    for (var d = 1; d <= 9; d++) {
        (function (dv) {
            var b = document.createElement('button');
            b.className = 'sk-num';
            b.textContent = dv;
            b.addEventListener('click', function () { enterNumber(dv); });
            numpadEl.appendChild(b);
        })(d);
    }

    // 键盘
    document.addEventListener('keydown', function (e) {
        if (selR < 0) return;
        var r = selR, c = selC;
        if (e.key >= '1' && e.key <= '9') { enterNumber(+e.key); e.preventDefault(); return; }
        if (e.key === 'Backspace' || e.key === 'Delete' || e.key === '0') { eraseCell(); e.preventDefault(); return; }
        var nr = r, nc = c;
        if (e.key === 'ArrowUp') nr = r > 0 ? r - 1 : r;
        else if (e.key === 'ArrowDown') nr = r < 8 ? r + 1 : r;
        else if (e.key === 'ArrowLeft') nc = c > 0 ? c - 1 : c;
        else if (e.key === 'ArrowRight') nc = c < 8 ? c + 1 : c;
        else return;
        select(nr, nc);
        e.preventDefault();
    });

    // 语言切换时更新浮层文本
    document.addEventListener('languagechange', function () {
        if (overlayEl.classList.contains('show')) {
            overlaySub.textContent = fmt(seconds) + ' · ' + errors + ' ' + (window.I18N ? window.I18N.t('sk.hud.error') : '错误');
        }
    });

    newGame('easy');
})();