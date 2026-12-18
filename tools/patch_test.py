
p='tests/smoke.test.mjs'
s=open(p).read()
a='''await click("tbl:bg16");
assert.ok(api.log.at(-1).text.includes("Ведущее фоновое состояние"));'''
assert a in s
s=s.replace(a,'''{
  const nBefore = api.log.length;
  await click("tbl:bg16");
  const joined = api.log.slice(nBefore - 1).map((m) => m.text).join("\\n");
  assert.ok(joined.includes("Ведущее фоновое состояние"));
}''')
s += r'''
// Полный Паспорт героя: все 9 граней A..I, лимиты Telegram, без буквы е с точками
{
  const { calculatePassport, buildPassportMessages, buildFullPassportText, buildHeroCaption, PASSPORT } = await import("../src/passport.js");
  assert.deepEqual(PASSPORT.positions.map((p) => p.id), ["A", "B", "C", "D", "E", "F", "G", "H", "I"]);
  assert.equal(PASSPORT.arcana.length, 22);
  for (const [birth, gender] of [["10.02.1979", "f"], ["10.02.1979", "m"], ["23.11.1985", "f"]]) {
    const ps = calculatePassport(birth);
    assert.equal(Object.keys(ps.positions).length, 9);
    const msgs = buildPassportMessages(birth, gender);
    const all = msgs.join("\n");
    for (const p of PASSPORT.positions) assert.ok(all.includes("Грань " + p.id + " · " + p.name), birth + " " + gender + ": нет грани " + p.id);
    assert.ok(all.includes("ТВОЯ ПРИРОДА") && all.includes("Дополнительные особенности") && all.includes("Принятие решений"));
    for (const m of msgs) assert.ok(m.length <= 3800, "Сообщение паспорта длиннее 3800: " + m.length);
    const cap = buildHeroCaption({ name: "Майя", birth }, gender);
    assert.ok(cap.length <= 1000, "Подпись портрета длиннее 1000");
    assert.equal(/[\u0451\u0401]/.test(all + cap + buildFullPassportText(birth, gender)), false, "Буква е с точками в паспорте");
  }
  const storeP = new MemoryUserStore();
  const apiP = new MockTelegramApi();
  const UP = 909090;
  let pid = 1;
  const send = (u) => handleUpdate(apiP, storeP, u);
  const clickP = (data) => send({ update_id: pid++, callback_query: { id: "p" + pid, data, from: { id: UP }, message: { message_id: pid, chat: { id: UP } } } });
  const textP = (text) => send({ update_id: pid++, message: { message_id: pid, chat: { id: UP }, from: { id: UP }, text } });
  await send({ update_id: pid++, message: { message_id: pid, chat: { id: UP }, from: { id: UP }, text: "/start" } });
  await clickP("st:go_init");
  await textP("Майя");
  await textP("10.02.1979");
  await clickP("init:g:f");
  await clickP("st:next");
  const n0 = apiP.log.length;
  await clickP("st:done_elder");
  const heroMsgs = apiP.log.slice(n0);
  const portrait = heroMsgs.find((m) => m.kind === "photo" && /hero_f_portrait\.jpg$/.test(m.file || ""));
  assert.ok(portrait, "Нет портрета героя");
  assert.ok(portrait.text.length <= 1000, "Подпись портрета длиннее 1000");
  const passportMsgs = heroMsgs.filter((m) => m.kind !== "photo");
  const joined = passportMsgs.map((m) => m.text).join("\n");
  for (const id of ["A", "B", "C", "D", "E", "F", "G", "H", "I"]) assert.ok(joined.includes("Грань " + id + " · "), "В чате нет грани " + id);
  const lastHero = heroMsgs.at(-1);
  const lastBtns = (((lastHero.extra || {}).reply_markup || {}).inline_keyboard || []).flat();
  assert.ok(lastBtns.some((b) => b.callback_data === "st:done_hero" && b.text === "Продолжить путь →"), "Кнопка «Продолжить путь →» должна быть на последнем сообщении паспорта");
  for (const m of heroMsgs) {
    assert.ok(m.text.length <= (m.kind === "photo" ? 1000 : 4096), "Превышен лимит Telegram на шаге героя");
    assert.equal(/[\u0451\u0401]/.test(m.text), false, "Буква е с точками на шаге героя");
  }
  const uP = await storeP.get(UP);
  for (const id of ["A", "B", "C", "D", "E", "F", "G", "H", "I"]) assert.ok(uP.results.hero.full.includes("Грань " + id + " · "), "В таблице результатов нет грани " + id);
  console.log("✓ Паспорт героя: портрет + полная «Твоя природа» + все 9 граней A..I (" + passportMsgs.length + " сообщений), сохранен в таблице результатов");
}
'''
open(p,'w').write(s)
print("patched")
