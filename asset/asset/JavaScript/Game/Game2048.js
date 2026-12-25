/* ============================================================
   Game2048 游戏逻辑（自包含，纯离线）
   - 4×4 网格 · 方向键 + 触屏滑动
   - 分数 / 最高分（localStorage 持久化）
   - 达成 2048 弹胜利框，可选择继续
   ============================================================ */
(function () {
    var SIZE = 4;
    var STORAGE_KEY = 'toolbox-2048-best';
    var bestScore = loadBest();

    var grid = [];                 // grid[row][col] = value 或 null
    var tiles = [];                // 当前 DOM 方块 {value,row,col,el}
    var score = 0;
    var wonShown = false;          // 是否已展示过"胜利"浮层
    var overShown = false;         // 是否已展示过"结束"浮层

    var boardEl = document.getElementById('t8Board');
    var scoreEl = document.getElementById('t8Score');
    var bestEl = document.getElementById('t8Best');
    var overlayEl = document.getElementById('t8Overlay');
    var overlayTitle = document.getElementById('t8OverlayTitle');
    var overlaySub = document.getElementById('t8OverlaySub');
    var keepBtn = document.getElementById('t8Keep');
    var againBtn = document.getElementById('t8Again');
    var newBtn = document.getElementById('t8NewGame');

    var PAD = 10, GAP = 10;        // 与 CSS .t8-board 保持一致

    function loadBest() {
        try { return parseInt(localStorage.getItem(STORAGE_KEY), 10) || 0; }
        catch (e) { return 0; }
    }
    function saveBest() {
        try { localStorage.setItem(STORAGE_KEY, String(bestScore)); } catch (e) {}
    }

    /* ----- 网格工具 ----- */
    function emptyGrid() {
        var g = [];
        for (var r = 0; r < SIZE; r++) { g.push(new Array(SIZE).fill(null)); }
        return g;
    }
    function emptyCells() {
        var list = [];
        for (var r = 0; r < SIZE; r++) {
            for (var c = 0; c < SIZE; c++) {
                if (grid[r][c] === null) list.push({ row: r, col: c });
            }
        }
        return list;
    }
    function addRandom() {
        var cells = emptyCells();
        if (!cells.length) return;
        var pick = cells[Math.floor(Math.random() * cells.length)];
        grid[pick.row][pick.col] = (Math.random() < 0.9) ? 2 : 4;
    }
    function anyMoves() {
        for (var r = 0; r < SIZE; r++) {
            for (var c = 0; c < SIZE; c++) {
                if (grid[r][c] === null) return true;
                var v = grid[r][c];
                if (c + 1 < SIZE && grid[r][c + 1] === v) return true;
                if (r + 1 < SIZE && grid[r + 1][c] === v) return true;
            }
        }
        return false;
    }

    /* ----- 移动/合并（返回是否发生移动） ----- */
    // dir: 'left' | 'right' | 'up' | 'down'
    function move(dir) {
        var moved = false;
        var changed = grid.map(function (r) { return r.slice(); });

        if (dir === 'left' || dir === 'right') {
            for (var r = 0; r < SIZE; r++) {
                var line = grid[r].slice();
                var res = slideLine(line, dir === 'left');
                grid[r] = res.line;
                // 对比是否变化
                for (var c = 0; c < SIZE; c++) if (grid[r][c] !== changed[r][c]) moved = true;
                score += res.gained;
            }
        } else {
            for (var c = 0; c < SIZE; c++) {
                var col = [];
                for (r = 0; r < SIZE; r++) col.push(grid[r][c]);
                var res2 = slideLine(col, dir === 'up');
                for (r = 0; r < SIZE; r++) grid[r][c] = res2.line[r];
                for (r = 0; r < SIZE; r++) if (grid[r][c] !== changed[r][c]) moved = true;
                score += res2.gained;
            }
        }
        return moved;
    }

    function slideLine(line, forward) {
        // forward=true 表示向第一个下标方向（left/up）滑动
        var arr = forward ? line.slice() : line.slice().reverse();
        var out = [];
        var gained = 0;
        var i = 0;
        while (i < arr.length) {
            var v = arr[i];
            if (v === null) { i++; continue; }
            if (i + 1 < arr.length && arr[i + 1] === v) {
                out.push(v * 2);
                gained += v * 2;
                i += 2;
            } else {
                out.push(v);
                i += 1;
            }
        }
        while (out.length < SIZE) out.push(null);
        if (!forward) {
            // reverse 后 out 是反向的，需再反转回原坐标序（right/down）
            var result = out.slice();
            // 对 right/down：原数组被 reverse 过，结果也要映射回正确下标
            result = placeFromReversed(out, line, forward);
            return { line: result, gained: gained };
        }
        return { line: out, gained: gained };
    }

    function placeFromReversed(processed, original) {
        // original 是处理前的 line；processed 是 slideLine 在 reverse 后的中间结果，
        // 其"向前"方向对应 original 的下标 (SIZE-1) → 0。
        var result = new Array(SIZE).fill(null);
        var cur = 0;
        for (var k = 0; k < SIZE; k++) {
            var v = processed[k];
            if (v === null) continue;
            result[SIZE - 1 - cur] = v;
            cur++;
        }
        return result;
    }

    /* ----- 渲染 ----- */
    function geometry() {
        var w = boardEl.clientWidth - 2 * PAD;
        var cell = (w - GAP * (SIZE - 1)) / SIZE;
        return { cell: cell, boardW: boardEl.clientWidth, boardH: boardEl.clientHeight };
    }

    function render() {
        // 移除旧方块
        tiles.forEach(function (t) { t.el.remove(); });
        tiles = [];
        var g = geometry();
        for (var r = 0; r < SIZE; r++) {
            for (var c = 0; c < SIZE; c++) {
                var v = grid[r][c];
                if (v === null) continue;
                var el = document.createElement('div');
                el.className = 't8-tile t' + v;
                el.textContent = v;
                positionTile(el, r, c, g);
                boardEl.appendChild(el);
                tiles.push({ value: v, row: r, col: c, el: el });
            }
        }
        scoreEl.textContent = score;
        if (score > bestScore) { bestScore = score; saveBest(); }
        bestEl.textContent = bestScore;
    }

    function positionTile(el, r, c, g) {
        var cell = g.cell;
        var left = PAD + c * (cell + GAP);
        var top = PAD + r * (cell + GAP);
        el.style.width = cell + 'px';
        el.style.height = cell + 'px';
        el.style.left = left + 'px';
        el.style.top = top + 'px';
        el.style.fontSize = cell * (el.textContent.length > 3 ? 0.34 : el.textContent.length > 2 ? 0.46 : 0.56) + 'px';
    }

    /* ----- 浮层 ----- */
    function showOverlay(type) {
        if (type === 'win') {
            overlayTitle.textContent = (window.I18N && window.I18N.t('t8.win.title')) || '你赢了！';
            overlaySub.textContent = (window.I18N && window.I18N.t('t8.win.sub')) || '达到 2048！可以继续挑战更大的数字';
            keepBtn.style.display = '';
        } else {
            overlayTitle.textContent = (window.I18N && window.I18N.t('t8.lose.title')) || '游戏结束';
            overlaySub.textContent = (window.I18N && window.I18N.t('t8.lose.sub')) || '没有可移动的格子了，再来一局吧';
            keepBtn.style.display = 'none';
        }
        overlayEl.classList.add('show');
    }

    function checkState() {
        if (overlayEl.classList.contains('show')) return;
        // 胜利
        if (!wonShown) {
            for (var r = 0; r < SIZE; r++) {
                for (var c = 0; c < SIZE; c++) {
                    if (grid[r][c] >= 2048) {
                        wonShown = true;
                        showOverlay('win');
                        return;
                    }
                }
            }
        }
        // 结束
        if (!overShown && !anyMoves()) {
            overShown = true;
            showOverlay('lose');
        }
    }

    /* ----- 操作 ----- */
    function doMove(dir) {
        var moved = move(dir);
        if (!moved) return;
        addRandom();
        render();
        checkState();
    }

    function newGame() {
        score = 0;
        wonShown = false;
        overShown = false;
        grid = emptyGrid();
        addRandom();
        addRandom();
        overlayEl.classList.remove('show');
        render();
    }

    /* ----- 输入：方向键 ----- */
    document.addEventListener('keydown', function (e) {
        var key = e.key;
        var dir = null;
        if (key === 'ArrowLeft' || key === 'a' || key === 'A') dir = 'left';
        else if (key === 'ArrowRight' || key === 'd' || key === 'D') dir = 'right';
        else if (key === 'ArrowUp' || key === 'w' || key === 'W') dir = 'up';
        else if (key === 'ArrowDown' || key === 's' || key === 'S') dir = 'down';
        if (dir) { e.preventDefault(); doMove(dir); }
    });

    /* ----- 输入：触屏滑动 ----- */
    var touchX = null, touchY = null;
    boardEl.addEventListener('touchstart', function (e) {
        var t = e.changedTouches[0];
        touchX = t.clientX; touchY = t.clientY;
    }, { passive: true });
    boardEl.addEventListener('touchend', function (e) {
        if (touchX === null) return;
        var t = e.changedTouches[0];
        var dx = t.clientX - touchX, dy = t.clientY - touchY;
        var adx = Math.abs(dx), ady = Math.abs(dy);
        if (Math.max(adx, ady) < 24) return;   // 忽略误触
        var dir = (adx > ady) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
        touchX = touchY = null;
        doMove(dir);
    }, { passive: true });

    /* ----- 鼠标拖拽（桌面端，也提供滑动手感） ----- */
    var mouseX = null, mouseY = null;
    boardEl.addEventListener('mousedown', function (e) {
        mouseX = e.clientX; mouseY = e.clientY;
    });
    document.addEventListener('mouseup', function (e) {
        if (mouseX === null) return;
        var dx = e.clientX - mouseX, dy = e.clientY - mouseY;
        var adx = Math.abs(dx), ady = Math.abs(dy);
        if (Math.max(adx, ady) < 20) { mouseX = mouseY = null; return; }
        var dir = (adx > ady) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
        mouseX = mouseY = null;
        doMove(dir);
    });

    /* ----- 按钮 ----- */
    if (newBtn) newBtn.addEventListener('click', newGame);
    if (againBtn) againBtn.addEventListener('click', newGame);
    if (keepBtn) {
        keepBtn.addEventListener('click', function () { overlayEl.classList.remove('show'); });
    }

    /* ----- 窗口尺寸变化时重排方块 ----- */
    window.addEventListener('resize', function () {
        var g = geometry();
        tiles.forEach(function (t) { positionTile(t.el, t.row, t.col, g); });
    });
    document.addEventListener('languagechange', function () {
        if (overlayEl.classList.contains('show')) {
            var type = overShown && !wonShown ? 'lose' : 'win';
            showOverlay(type);
        }
    });

    newGame();
})();