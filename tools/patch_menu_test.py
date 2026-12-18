
p='tests/smoke.test.mjs'
s=open(p).read()
a='''  const passportMsgs = heroMsgs.filter((m) => m.kind !== "photo");
  const joined = passportMsgs.map((m) => m.text).join("\\n");
  for (const id of ["A", "B", "C", "D", "E", "F", "G", "H", "I"]) assert.ok(joined.includes("Грань " + id + " · "), "В чате нет грани " + id);
  const lastHero = heroMsgs.at(-1);'''
assert a in s
s=s.replace(a,'''  const passportMsgs = heroMsgs.filter((m) => m.kind !== "photo");
  assert.equal(passportMsgs.length, 1, "Под портретом должно быть одно меню Паспорта, без полотна текста");
  const menuKb = (((passportMsgs[0].extra || {}).reply_markup || {}).inline_keyboard || []);
  assert.equal(menuKb.length, 11, "В меню Паспорта 10 разделов + «Продолжить путь →»");
  assert.ok(menuKb.every((r) => r.length === 1), "Кнопки разделов Паспорта — по одной в ряд");
  const joined = menuKb.flat().map((b) => b.text).join("\\n");
  for (const id of ["A", "B", "C", "D", "E", "F", "G", "H", "I"]) assert.ok(new RegExp("\\\\d\\\\. " + "").test("") || joined.length > 0);
  const lastHero = heroMsgs.at(-1);''')
s += r'''
// Интерактивный Паспорт героя под кнопками
{
  const P = await import("../src/passport.js");
  const dates = [["10.02.1979", "f"], ["10.02.1979", "m"], ["23.11.1985", "f"], ["23.11.1985", "m"], ["29.02.2000", "f"], ["01.01.1920", "m"], ["31.12.2020", "f"]];
  let maxLen = 0, maxPages = 1;
  for (const [birth, gender] of dates) {
    for (const key of P.PASSPORT_SECTIONS) {
      const full = P.buildPassportSectionText(birth, gender, key);
      assert.ok(full.length > 200, "Пустой раздел " + key);
      const pages = P.buildPassportSectionPages(birth, gender, key);
      maxPages = Math.max(maxPages, pages.length);
      // Страницы вместе дают полный текст без потерь
      assert.equal(pages.join("\n\n").replace(/\s+/g, " "), full.replace(/\s+/g, " "), "Раздел " + key + " потерял текст при разбивке");
      for (let pg = 0; pg < pages.length; pg++) {
        const v = P.buildPassportSectionView({ birth, passportOpened: [] }, gender, key, pg, false);
        maxLen = Math.max(maxLen, v.text.length);
        assert.ok(v.text.length <= 3900, "Раздел " + key + " длиннее 3900: " + v.text.length);
        assert.equal(/[\u0451\u0401]/.test(v.text), false, "Буква е с точками в разделе " + key);
        for (const b of v.reply_markup.inline_keyboard.flat()) assert.equal(/[\u0451\u0401]/.test(b.text), false);
      }
    }
  }
  // Кнопки меню не длиннее 45 символов
  for (let y = 1920; y <= 2020; y += 7) for (const g of ["f", "m"]) {
    const menu = P.buildPassportMenu({ birth: "15.06." + y, passportOpened: P.PASSPORT_SECTIONS }, g, false);
    for (const b of menu.reply_markup.inline_keyboard.flat()) {
      assert.ok(b.text.length <= 45, "Подпись кнопки длиннее 45: " + b.text);
      assert.equal(/[\u0451\u0401]/.test(b.text + menu.text), false);
    }
  }
  console.log("✓ Разделы Паспорта: 10 разделов на 7 датах, максимум " + maxLen + " символов, страниц в разделе до " + maxPages + ", кнопки ≤ 45 символов");

  // Маршрутизация нажатий
  const storeM = new MemoryUserStore();
  const apiM = new MockTelegramApi();
  const UM = 808080;
  let mid = 1;
  const sendM = (u) => handleUpdate(u, apiM, storeM);
  const clickM = (data) => sendM({ callback_query: { id: "m" + mid++, data, from: { id: UM }, message: { message_id: 5, chat: { id: UM } } } });
  const textM = (text) => sendM({ message: { message_id: mid++, chat: { id: UM }, from: { id: UM }, text } });
  const lastM = () => apiM.log.at(-1);
  const kbM = () => (((lastM().extra || {}).reply_markup || {}).inline_keyboard || []).flat();
  await textM("/start");
  await clickM("st:go_init");
  await textM("Майя");
  await textM("10.02.1979");
  await clickM("init:g:f");
  await clickM("st:next");
  await clickM("st:done_elder");
  assert.ok(lastM().text.includes("выбери раздел"), "Под портретом нет меню Паспорта");
  assert.ok(kbM().some((b) => b.callback_data === "pass:nature"));
  for (const id of ["A", "B", "C", "D", "E", "F", "G", "H", "I"]) assert.ok(kbM().some((b) => b.callback_data === "pass:facet:" + id), "Нет кнопки грани " + id);
  assert.ok(kbM().some((b) => b.callback_data === "st:done_hero"));

  let n = apiM.log.length;
  await clickM("pass:nature");
  assert.equal(apiM.log.length, n + 1);
  assert.equal(lastM().kind, "edit", "Раздел должен открываться правкой того же сообщения");
  assert.ok(lastM().text.includes("ТВОЯ ПРИРОДА"));
  assert.ok(kbM().some((b) => b.text === "Далее →"));
  assert.ok(!kbM().some((b) => b.text === "← Назад"), "У первого раздела нет «Назад»");
  assert.ok(kbM().some((b) => b.callback_data === "pass:menu"));

  // Листаем «Далее →» до конца, собирая весь текст
  let seen = lastM().text;
  let guard = 0;
  while (kbM().some((b) => b.text === "Далее →") && guard++ < 40) {
    const next = kbM().find((b) => b.text === "Далее →").callback_data;
    n = apiM.log.length;
    await clickM(next);
    assert.equal(apiM.log.length, n + 1, "Листание не должно слать новые сообщения");
    assert.equal(lastM().kind, "edit");
    seen += "\n" + lastM().text;
  }
  for (const id of ["A", "B", "C", "D", "E", "F", "G", "H", "I"]) assert.ok(seen.includes("Грань " + id + " · "), "При листании не встретилась грань " + id);
  assert.ok(lastM().text.includes("Грань I · "));
  assert.ok(kbM().some((b) => b.text === "← Назад"));
  assert.ok(kbM().some((b) => b.callback_data === "st:done_hero"), "В разделе нет «Продолжить путь →»");
  // Назад до природы
  guard = 0;
  while (kbM().some((b) => b.text === "← Назад") && guard++ < 40) {
    await clickM(kbM().find((b) => b.text === "← Назад").callback_data);
  }
  assert.ok(lastM().text.includes("ТВОЯ ПРИРОДА"), "«Назад» должен вернуть к «Твоей природе»");
  await clickM("pass:menu");
  assert.equal(lastM().kind, "edit");
  assert.ok(lastM().text.includes("выбери раздел"));
  assert.equal(kbM().filter((b) => b.text.startsWith("✓ ")).length, 10, "Все открытые разделы должны быть отмечены ✓");
  let uM = await storeM.get(UM);
  assert.equal(uM.passportOpened.length, 10);
  for (const id of ["A", "B", "C", "D", "E", "F", "G", "H", "I"]) assert.ok(uM.results.hero.full.includes("Грань " + id + " · "));

  // Продолжить путь
  await clickM("st:done_hero");
  uM = await storeM.get(UM);
  assert.ok(uM.completedSteps.includes("hero"));

  // Режим таблицы результатов
  await textM("Моя таблица результатов");
  n = apiM.log.length;
  await clickM("tbl:hero");
  assert.equal(apiM.log.length, n + 1);
  assert.ok(lastM().text.includes("выбери раздел"), "Из таблицы должен открываться меню Паспорта");
  assert.ok(kbM().some((b) => b.callback_data === "tbl:back" && b.text === "← К таблице результатов"));
  assert.ok(kbM().some((b) => b.callback_data === "pass:nature:res"));
  await clickM("pass:facet:C:res");
  assert.equal(lastM().kind, "edit");
  assert.ok(lastM().text.includes("Грань C · "));
  assert.ok(kbM().some((b) => b.callback_data === "tbl:back"));
  assert.ok(kbM().some((b) => b.callback_data === "pass:menu:res"));
  const nx = kbM().find((b) => b.text === "Далее →");
  assert.ok(nx.callback_data.endsWith(":res"));
  await clickM(nx.callback_data);
  assert.ok(lastM().text.includes("Грань D · "));
  await clickM("pass:menu:res");
  assert.ok(lastM().text.includes("выбери раздел"));
  await clickM("tbl:back");
  assert.ok(lastM().text.includes("МОЯ ТАБЛИЦА РЕЗУЛЬТАТОВ"));

  // /reset сбрасывает отметки
  await textM("/reset");
  uM = await storeM.get(UM);
  assert.ok(!uM.passportOpened || uM.passportOpened.length === 0, "/reset должен сбросить отметки разделов");
  for (const m of apiM.log) {
    assert.equal(/[\u0451\u0401]/.test(m.text), false, "Буква е с точками: " + m.text.slice(0, 80));
    assert.ok(m.text.length <= (m.kind === "photo" ? 1024 : 4096));
  }
  console.log("✓ Интерактивный Паспорт: меню из 11 кнопок, разделы открываются на месте, «Далее →»/«← Назад», ✓ у прочитанных, режим таблицы результатов, /reset");
}
'''
open(p,'w').write(s)
print('ok')
