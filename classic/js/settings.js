/* The settings dialog. BJ.openSettings(current, presets, onSave) edits a copy and hands it back. */
(function (root) {
  'use strict';
  const BJ = root.BJ;
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  BJ.esc = esc;

  BJ.STYLES = {
    basic: 'Plays basic strategy',
    counter: 'Counts cards',
    cautious: 'Never risks busting',
    hunch: 'Plays hunches',
  };

  const options = (list, value) => list.map(([v, label]) => `<option value="${v}"${String(v) === String(value) ? ' selected' : ''}>${esc(label)}</option>`).join('');
  const select = (name, label, list, value, hint = '') =>
    `<label class="field"><span>${label}</span><select name="${name}">${options(list, value)}</select>${hint ? `<small>${hint}</small>` : ''}</label>`;
  const check = (name, label, on) =>
    `<label class="check"><input type="checkbox" name="${name}"${on ? ' checked' : ''}><span>${label}</span></label>`;

  const RULE_KEYS = Object.keys(BJ.DEFAULT_RULES);
  const sameRules = (a, b) => RULE_KEYS.every((k) => a[k] === b[k]);

  BJ.openSettings = function (current, inRound, onSave) {
    const draft = JSON.parse(JSON.stringify(current));
    const form = $('settings-form');
    const dialog = $('settings');
    const r = draft.rules;

    const presetOptions = () => {
      const all = [...BJ.PRESETS, ...draft.presets];
      const hit = all.find((p) => sameRules(p.rules, readRules()));
      return { html: `<option value="">Custom rules</option><optgroup label="Typical casinos">${options(BJ.PRESETS.map((p) => [p.id, p.name]), hit && hit.id)}</optgroup>` +
        (draft.presets.length ? `<optgroup label="Saved by you">${options(draft.presets.map((p) => [p.id, p.name]), hit && hit.id)}</optgroup>` : ''), hit };
    };

    form.innerHTML = `
      <header><h2 id="settings-title">Table settings</h2>
        <p class="edge" id="edge" aria-live="polite"></p></header>
      <div class="body">
        <fieldset><legend>Casino rules</legend>
          <label class="field wide"><span>Preset</span><select id="preset"></select><small id="preset-note"></small></label>
          <div class="grid">
            ${select('decks', 'Decks in the shoe', [1, 2, 3, 4, 5, 6, 7, 8].map((n) => [n, n === 1 ? '1 deck (52 cards)' : `${n} decks (${n * 52} cards)`]), r.decks)}
            <label class="field"><span>Dealt before shuffling</span><span class="range"><input type="range" name="penetration" min="40" max="95" step="5" value="${Math.round(r.penetration * 100)}"><output id="pen"></output></span><small id="pen-note"></small></label>
            ${select('blackjackPays', 'Blackjack pays', BJ.PAYOUTS.map(([v, l, n]) => [v, n ? `${l} (${n})` : l]), r.blackjackPays)}
            ${select('hitSoft17', 'Dealer on soft 17', [[false, 'Stands'], [true, 'Hits']], r.hitSoft17)}
            ${select('holeCard', 'Dealer’s hole card', [['peek', 'Dealt and checked'], ['none', 'None, all bets at risk'], ['original', 'None, first bet at risk']], r.holeCard, 'What a late dealer blackjack can take')}
            ${select('doubleOn', 'Double down on', [['any', 'Any two cards'], ['9-11', 'Hard 9, 10 or 11'], ['10-11', 'Hard 10 or 11']], r.doubleOn)}
            ${select('maxHands', 'Split up to', [[2, '2 hands'], [3, '3 hands'], [4, '4 hands']], r.maxHands)}
          </div>
          <div class="checks">
            ${check('doubleAfterSplit', 'Double after splitting', r.doubleAfterSplit)}
            ${check('surrender', 'Late surrender', r.surrender)}
            ${check('insurance', 'Insurance (pays 2 to 1)', r.insurance)}
            ${check('resplitAces', 'Split aces again', r.resplitAces)}
            ${check('hitSplitAces', 'Draw more cards to split aces', r.hitSplitAces)}
          </div>
          <div class="grid">
            <label class="field"><span>Table minimum</span><input type="number" name="minBet" min="1" max="10000" step="1" value="${r.minBet}" required></label>
            <label class="field"><span>Table maximum</span><input type="number" name="maxBet" min="1" max="100000" step="1" value="${r.maxBet}" required></label>
          </div>
          <div class="save-preset"><label class="field"><span>Keep these rules as a preset</span><input type="text" id="preset-name" maxlength="40" placeholder="My local casino"></label>
            <button type="button" id="save-preset">Save preset</button><button type="button" id="delete-preset" hidden>Delete preset</button></div>
        </fieldset>
        <fieldset><legend>Players</legend>
          <p>Seat 1 is dealt first, on the right. Choose “Person” for each hand you want to play, or to pass the screen around.</p>
          <ol class="seat-list">${draft.seats.map((s, i) => `
            <li><input type="text" data-name="${i}" aria-label="Name for seat ${i + 1}" maxlength="14" value="${esc(s.name)}">
            <select data-seat="${i}" aria-label="Who sits in seat ${i + 1}">${options([['empty', 'Empty seat'], ['human', 'Person'], ...Object.entries(BJ.STYLES).map(([k, v]) => [k, `Computer: ${v.toLowerCase()}`])], s.type === 'bot' ? s.style : s.type)}</select></li>`).join('')}
          </ol>
          <div class="grid">
            <label class="field"><span>Starting bankroll</span><input type="number" name="bankroll" min="10" max="10000000" value="${draft.bankroll}" required></label>
          </div>
          ${check('resetBankrolls', 'Reset everyone to the starting bankroll', false)}
        </fieldset>
        <fieldset><legend>Learning</legend>
          <div class="grid">
            ${select('advice', 'Strategy advice', [['before', 'Show the best play first'], ['after', 'Only tell me about mistakes'], ['off', 'Off']], draft.advice)}
            ${select('system', 'Counting system', Object.entries(BJ.COUNTS).map(([k, v]) => [k, v.name]), draft.system)}
            ${select('countMode', 'Running count', [['show', 'Always show it'], ['quiz', 'Hide it and let me check mine']], draft.countMode)}
            ${select('quizEvery', 'Remind me to check my count', [[0, 'Never'], [1, 'Every round'], [3, 'Every 3 rounds'], [5, 'Every 5 rounds']], draft.quizEvery)}
            ${select('speed', 'Dealing speed', [[2, 'Slow'], [1, 'Normal'], [0.4, 'Fast'], [0, 'Instant']], draft.speed)}
          </div>
          ${check('tags', 'Mark each card with its count value', draft.tags)}
        </fieldset>
      </div>
      <footer><p id="settings-error" role="alert"></p><button type="button" id="cancel">Cancel</button><button type="submit" class="primary">Save settings</button></footer>`;

    const el = form.elements;
    function readRules() {
      return {
        decks: +el.decks.value,
        penetration: +el.penetration.value / 100,
        blackjackPays: +el.blackjackPays.value,
        hitSoft17: el.hitSoft17.value === 'true',
        holeCard: el.holeCard.value,
        doubleOn: el.doubleOn.value,
        doubleAfterSplit: el.doubleAfterSplit.checked,
        maxHands: +el.maxHands.value,
        resplitAces: el.resplitAces.checked,
        hitSplitAces: el.hitSplitAces.checked,
        surrender: el.surrender.checked,
        insurance: el.insurance.checked,
        minBet: +el.minBet.value,
        maxBet: +el.maxBet.value,
      };
    }
    function writeRules(rules) {
      for (const k of RULE_KEYS) {
        if (k === 'penetration') el[k].value = Math.round(rules[k] * 100);
        else if (typeof rules[k] === 'boolean' && k !== 'hitSoft17') el[k].checked = rules[k];
        else el[k].value = String(rules[k]);
      }
    }
    let timer;
    function refresh() {
      const rules = readRules();
      const { html, hit } = presetOptions();
      $('preset').innerHTML = html;
      $('preset-note').textContent = hit ? hit.note || '' : '';
      $('delete-preset').hidden = !hit || !draft.presets.includes(hit);
      $('pen').textContent = `${el.penetration.value}%`;
      const size = rules.decks * 52;
      $('pen-note').textContent = `Shuffles after about ${Math.round(size * rules.penetration)} of ${size} cards`;
      clearTimeout(timer);
      $('edge').textContent = 'Working out the house edge';
      timer = setTimeout(() => {
        const e = BJ.strategyFor(rules).edge * 100;
        $('edge').innerHTML = e >= 0 ? `House edge with basic strategy: <b>${e.toFixed(2)}%</b>` : `Player edge with basic strategy: <b>${(-e).toFixed(2)}%</b>`;
      }, 120);
    }
    form.oninput = (e) => { if (e.target.name && e.target.name !== 'bankroll') refresh(); };
    $('preset').onchange = (e) => {
      const p = [...BJ.PRESETS, ...draft.presets].find((x) => x.id === e.target.value);
      if (p) writeRules(p.rules);
      refresh();
    };
    $('save-preset').onclick = () => {
      const name = $('preset-name').value.trim();
      if (!name) { $('settings-error').className = 'fail'; $('settings-error').textContent = 'Type a name for the preset first.'; $('preset-name').focus(); return; }
      $('settings-error').textContent = '';
      const rules = readRules();
      draft.presets = draft.presets.filter((p) => p.name !== name && !sameRules(p.rules, rules));
      draft.presets.push({ id: `own-${Date.now()}`, name, rules });
      $('preset-name').value = '';
      refresh();
      onSave({ presets: draft.presets }, true);
    };
    $('delete-preset').onclick = () => {
      draft.presets = draft.presets.filter((p) => p.id !== $('preset').value);
      refresh();
      onSave({ presets: draft.presets }, true);
    };
    $('preset-name').onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); $('save-preset').click(); } };
    $('cancel').onclick = () => dialog.close();
    dialog.onclose = () => clearTimeout(timer);
    form.onsubmit = (e) => {
      const rules = readRules();
      const fail = (msg) => { e.preventDefault(); $('settings-error').className = 'fail'; $('settings-error').textContent = msg; };
      if (rules.maxBet < rules.minBet) return fail('The table maximum must be at least the minimum.');
      const seats = draft.seats.map((s, i) => {
        const v = form.querySelector(`[data-seat="${i}"]`).value;
        const bot = v in BJ.STYLES;
        return { name: form.querySelector(`[data-name="${i}"]`).value.trim() || `Seat ${i + 1}`, type: bot ? 'bot' : v, style: bot ? v : 'basic' };
      });
      if (seats.every((s) => s.type === 'empty')) return fail('Fill at least one seat.');
      const bankroll = +el.bankroll.value;
      if (bankroll < rules.minBet) return fail('The starting bankroll must cover the table minimum.');
      onSave({
        rules, seats, bankroll, presets: draft.presets,
        advice: el.advice.value, system: el.system.value, countMode: el.countMode.value,
        quizEvery: +el.quizEvery.value, speed: +el.speed.value, tags: el.tags.checked,
        resetBankrolls: el.resetBankrolls.checked,
      }, false);
    };
    refresh();
    $('settings-error').textContent = '';
    if (inRound) $('settings-error').textContent = 'Rule and seat changes start after this hand.';
    dialog.showModal();
  };
})(window);
