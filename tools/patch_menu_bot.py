
p='src/bot.js'
s=open(p).read()
s=s.replace('import { buildHeroCaption, buildFullPassportText, buildPassportMessages } from "./passport.js";',
 'import { buildHeroCaption, buildFullPassportText, buildPassportMenu, buildPassportSectionView, passportNeighbor } from "./passport.js";')
a=s.index('      const parts = buildPassportMessages(user.birth, g);')
b=s.index('      return;\n    }\n\n    case "cards": {')
s=s[:a]+'''      const menu = buildPassportMenu(user, g, false);
      if (!menu) return api.sendMessage(chatId, txt, { reply_markup: ikb([[btn("Продолжить путь →", "st:done_hero")]]) });
      return api.sendMessage(chatId, menu.text, { reply_markup: menu.reply_markup });
'''+s[b:]

# results table hero
a='''      } else if (data.startsWith("tbl:")) {
        const id = data.slice(4);
        const item = user.results[id];
        if (item) {'''
assert a in s
s=s.replace(a,'''      } else if (data.startsWith("pass:")) {
        await handlePassportCallback(api, chatId, user, msgId, data);
        await store.save(userId, user);
      } else if (data === "tbl:hero" && user.birth && buildPassportMenu(user, g, true)) {
        const menu = buildPassportMenu(user, g, true);
        await editOrSend(api, chatId, msgId, menu.text, menu.reply_markup);
      } else if (data.startsWith("tbl:")) {
        const id = data.slice(4);
        const item = user.results[id];
        if (item) {''')

helper='''
// Интерактивный Паспорт героя: одно сообщение, разделы открываются на месте.
async function handlePassportCallback(api, chatId, user, msgId, data) {
  const g = user.gender || "f";
  const parts = data.split(":");
  const fromResults = parts[parts.length - 1] === "res";
  if (fromResults) parts.pop();
  const action = parts[1];
  if (action === "menu") {
    const menu = buildPassportMenu(user, g, fromResults);
    if (menu) await editOrSend(api, chatId, msgId, menu.text, menu.reply_markup);
    return;
  }
  let key = null;
  let page = 0;
  if (action === "nature") key = "nature";
  else if (action === "facet") key = parts[2];
  else if (action === "prev" || action === "next") {
    const nb = passportNeighbor(user.birth, g, parts[2], parseInt(parts[3], 10) || 0, action === "next" ? 1 : -1);
    key = nb.key;
    page = nb.page;
  } else if (action === "pg") {
    key = parts[2];
    page = parseInt(parts[3], 10) || 0;
  }
  if (!key) return;
  const view = buildPassportSectionView(user, g, key, page, fromResults);
  if (!view) return;
  if (!Array.isArray(user.passportOpened)) user.passportOpened = [];
  if (!user.passportOpened.includes(key)) user.passportOpened.push(key);
  await editOrSend(api, chatId, msgId, view.text, view.reply_markup);
}

'''
s=s.replace('async function editOrSend(', helper+'async function editOrSend(',1)
s=s.replace('''        wishes: { goals: [], quantum: "" },''','''        wishes: { goals: [], quantum: "" },
        passportOpened: [],''',1)
open(p,'w').write(s)
print('ok')
