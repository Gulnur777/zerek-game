/* ЗЕРЕК ортақ офлайн дерек схемасы және қауіпсіз экспорт көмекшілері. */
(function (root) {
  'use strict';

  const MAX_QUESTIONS = 200;
  const MAX_LESSON_BYTES = 2 * 1024 * 1024;
  const MAX_RESULT_BYTES = 5 * 1024 * 1024;
  const ID_RE = /^[A-Za-z0-9_-]{12,80}$/;

  function fail(message) { throw new Error(message); }
  function isObj(v) { return v !== null && typeof v === 'object' && !Array.isArray(v); }
  function cleanText(v, label, optional) {
    if (v === undefined && optional) return '';
    if (typeof v !== 'string') fail(label + ' мәтін болуы керек');
    return v;
  }
  function makeId() {
    if (root.crypto && typeof root.crypto.randomUUID === 'function') return root.crypto.randomUUID();
    const bytes = new Uint8Array(16);
    if (root.crypto && typeof root.crypto.getRandomValues === 'function') root.crypto.getRandomValues(bytes);
    else for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
    return Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
  }
  function validateLesson(d) {
    if (!isObj(d)) fail('Сабақ JSON нысаны болуы керек');
    if (d.version !== undefined && d.version !== 1) fail('Сабақ нұсқасы қолдау таппайды');
    if (typeof d.topic !== 'string' || !d.topic.trim()) fail('Сабақ атауы бос');
    if (!Array.isArray(d.questions) || !d.questions.length || d.questions.length > MAX_QUESTIONS) fail('1–200 сұрақ қажет');
    if (!Array.isArray(d.words) || d.words.some(w => typeof w !== 'string')) fail('Сөздер тізімі мәтіндерден тұруы керек');
    if (d.klass !== undefined && typeof d.klass !== 'string') fail('Сынып атауы мәтін болуы керек');
    if (d.reading !== undefined && typeof d.reading !== 'string') fail('Оқу мәтіні мәтін болуы керек');
    if (d.saveWrittenAnswers !== undefined && typeof d.saveWrittenAnswers !== 'boolean') fail('Жазбаша жауаптарды сақтау параметрі логикалық мән болуы керек');
    d.questions.forEach((q, i) => {
      const n = i + 1;
      if (!isObj(q) || typeof q.question !== 'string' || !q.question.trim()) fail(n + '-сұрақтың мәтіні жоқ');
      if (!Array.isArray(q.answers) || q.answers.length !== 4 || q.answers.some(a => typeof a !== 'string' || !a.trim())) fail(n + '-сұрақта төрт толық жауап болуы керек');
      if (typeof q.correct !== 'string' || !/^[A-D]+$/.test(q.correct)) fail(n + '-сұрақтың дұрыс жауабы A–D әріптерімен берілуі керек');
      if (q.explanation !== undefined && typeof q.explanation !== 'string') fail(n + '-сұрақтың түсіндірмесі мәтін болуы керек');
      if (q.objective !== undefined && typeof q.objective !== 'string') fail(n + '-сұрақтың оқу мақсаты мәтін болуы керек');
      if (q.skill !== undefined && typeof q.skill !== 'string') fail(n + '-сұрақтың дағды белгісі мәтін болуы керек');
      if (q.learningObjective !== undefined && typeof q.learningObjective !== 'string') fail(n + '-сұрақтың оқу мақсаты мәтін болуы керек');
      if (q.practice !== undefined) {
        if (!Array.isArray(q.practice) || q.practice.length > 10) fail(n + '-сұрақтағы бекіту жаттығуларының саны жарамсыз');
        q.practice.forEach((p, j) => {
          if (!isObj(p) || typeof p.prompt !== 'string' || !p.prompt.trim() || typeof p.answer !== 'string' || !p.answer.trim()) fail(n + '-сұрақтың ' + (j + 1) + '-бекіту жаттығуы жарамсыз');
          if (p.acceptedAnswers !== undefined && (!Array.isArray(p.acceptedAnswers) || p.acceptedAnswers.some(a => typeof a !== 'string'))) fail(n + '-сұрақтағы балама жауаптар тізімі жарамсыз');
        });
      }
    });
    if (typeof Blob !== 'undefined' && new Blob([JSON.stringify(d)]).size > MAX_LESSON_BYTES) fail('Сабақ файлы 2 МБ-тан үлкен');
    return d;
  }
  function validateResult(d) {
    if (!isObj(d) || !Array.isArray(d.attempts)) fail('Нәтиже JSON құрылымы жарамсыз: attempts тізімі жоқ');
    if (d.version !== undefined && d.version !== 1) fail('Нәтиже нұсқасы қолдау таппайды');
    if (d.schemaVersion !== undefined && d.schemaVersion !== 1) fail('Нәтиже схемасының нұсқасы қолдау таппайды');
    if (d.resultId !== undefined && d.resultId !== null && (typeof d.resultId !== 'string' || !ID_RE.test(d.resultId))) fail('resultId пішімі жарамсыз');
    if (!Number.isInteger(d.total) || d.total !== d.attempts.length || d.total < 0 || d.total > MAX_QUESTIONS) fail('Сұрақтар саны нәтиже жазбаларымен сәйкес емес');
    if (!Number.isInteger(d.correct) || d.correct < 0 || d.correct > d.total) fail('Дұрыс жауаптар саны жарамсыз');
    if (d.correct !== d.attempts.filter(a => isObj(a) && a.isCorrect === true).length) fail('Дұрыс жауаптар саны attempts дерегімен сәйкес емес');
    ['topic', 'klass', 'date', 'group', 'studentCode'].forEach(k => { if (d[k] !== undefined && typeof d[k] !== 'string') fail(k + ' өрісі мәтін болуы керек'); });
    ['repairResponse'].forEach(k => { if (d[k] !== undefined && typeof d[k] !== 'string') fail(k + ' өрісі мәтін болуы керек'); });
    d.attempts.forEach((a, i) => {
      if (!isObj(a) || typeof a.question !== 'string' || typeof a.isCorrect !== 'boolean') fail((i + 1) + '-жауап жазбасы жарамсыз');
      if (a.repaired !== undefined && typeof a.repaired !== 'boolean') fail((i + 1) + '-жауаптағы repaired өрісі логикалық мән болуы керек');
      if (a.repairResponse !== undefined && typeof a.repairResponse !== 'string') fail((i + 1) + '-жауаптағы repairResponse мәтін болуы керек');
      if (a.objective !== undefined && typeof a.objective !== 'string') fail((i + 1) + '-жауаптағы оқу мақсаты мәтін болуы керек');
      if (a.skill !== undefined && typeof a.skill !== 'string') fail((i + 1) + '-жауаптағы дағды белгісі мәтін болуы керек');
      if (a.repairResponses !== undefined && (!Array.isArray(a.repairResponses) || a.repairResponses.some(v => typeof v !== 'string'))) fail((i + 1) + '-жауаптағы repairResponses тізімі жарамсыз');
      if (a.practiceResults !== undefined) {
        if (!Array.isArray(a.practiceResults)) fail((i + 1) + '-жауаптағы practiceResults тізімі жарамсыз');
        a.practiceResults.forEach((p, j) => {
          if (!isObj(p) || !['correct', 'incorrect', 'wrong', 'skipped'].includes(p.status)) fail((i + 1) + '-жауаптың ' + (j + 1) + '-бекіту нәтижесі жарамсыз');
          if (p.correct !== undefined && typeof p.correct !== 'boolean') fail('Бекіту нәтижесіндегі correct өрісі жарамсыз');
          if (p.response !== undefined && typeof p.response !== 'string') fail('Бекіту нәтижесіндегі response өрісі мәтін болуы керек');
        });
      }
    });
    return d;
  }
  function unwrapResults(data) {
    if (isObj(data) && Array.isArray(data.records) && (data.zerekClassDashboard === 1 || data.zerekAnalyticsBundle === 1 || data.schemaVersion === 1)) {
      if (data.schemaVersion !== undefined && data.schemaVersion !== 1) fail('Жинақ JSON схемасының нұсқасы қолдау таппайды');
      if (data.records.length > 10000) fail('Жинақта 10 000-нан көп нәтиже бар');
      if (data.skills !== undefined && (!isObj(data.skills) || Object.values(data.skills).some(v => typeof v !== 'string'))) fail('Дағды тізімі жарамсыз');
      return data.records.map(r => {
        if (!isObj(r) || !Array.isArray(r.attempts)) return r;
        const out = Object.assign({}, r);
        if (!Number.isInteger(out.total)) out.total = out.attempts.length;
        if (!Number.isInteger(out.correct)) out.correct = out.attempts.filter(a => a && a.isCorrect === true).length;
        return out;
      });
    }
    return [data];
  }
  function normalizeResult(data, label) {
    if (data && data.result && isObj(data.result)) data = data.result;
    validateResult(data);
    const klass = data.klass || data.group || '';
    const studentCode = data.studentCode || data.code || '';
    return {
      schemaVersion: 1,
      resultId: data.resultId || '',
      date: data.date || '',
      topic: data.topic || 'Белгісіз',
      klass: ['6В', '6Г'].includes(klass) ? klass : String(klass),
      studentCode: String(studentCode),
      total: data.total,
      correct: data.correct,
      attempts: data.attempts.map(a => ({
        question: a.question,
        ...(typeof a.objective === 'string' ? { objective: a.objective } : {}),
        ...(typeof a.skill === 'string' ? { skill: a.skill } : {}),
        selected: String(a.selected ?? ''),
        correct: String(a.correct ?? a.correctAnswer ?? ''),
        isCorrect: a.isCorrect,
        repaired: a.repaired === true,
        practiceResults: Array.isArray(a.practiceResults) ? a.practiceResults.map(p => ({
          status: p.status === 'wrong' ? 'incorrect' : p.status,
          correct: p.correct === true || p.status === 'correct',
          prompt: String(p.prompt ?? ''),
          expected: String(p.expected ?? ''),
          ...(typeof p.response === 'string' ? { response: p.response } : {})
        })) : [],
        ...(typeof a.repairResponse === 'string' ? { repairResponse: a.repairResponse } : {}),
        ...(Array.isArray(a.repairResponses) ? { repairResponses: a.repairResponses.map(String) } : {})
      })),
      sourceLabel: label || ''
    };
  }
  function fingerprint(result) {
    return JSON.stringify({ date: result.date, topic: result.topic, total: result.total ?? result.attempts.length, correct: result.correct ?? result.attempts.filter(a => a.isCorrect).length, attempts: result.attempts });
  }
  function csvCell(value) {
    if (typeof value === 'number' && Number.isFinite(value)) return String(value);
    let s = String(value ?? '');
    if (/^[\s\u0000-\u001f]*[=+\-@]/.test(s)) s = "'" + s;
    return '"' + s.replace(/"/g, '""') + '"';
  }
  function safeSourceLabel(index) { return 'Нәтиже ' + String(index); }
  function duplicateCheck(existing, candidate) {
    if (candidate.resultId) {
      const same = existing.find(r => r.resultId === candidate.resultId);
      if (same) return { duplicate: true, conflict: fingerprint(same) !== fingerprint(candidate), suspected: false };
      return { duplicate: false, conflict: false, suspected: existing.some(r => !r.resultId && fingerprint(r) === fingerprint(candidate)) };
    }
    return { duplicate: false, conflict: false, suspected: existing.some(r => fingerprint(r) === fingerprint(candidate)) };
  }
  root.ZerekData = { MAX_RESULT_BYTES, MAX_LESSON_BYTES, makeId, validateLesson, validateResult, unwrapResults, normalizeResult, fingerprint, duplicateCheck, csvCell, safeSourceLabel };
})(typeof window !== 'undefined' ? window : globalThis);
