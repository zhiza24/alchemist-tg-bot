import weasyprint, subprocess, os
CG='/usr/share/fonts/truetype/sand-box/google/Cormorant Garamond/CormorantGaramond-VariableFont_wght.ttf'
MR='/usr/share/fonts/truetype/sand-box/google/Manrope/Manrope-VariableFont_wght.ttf'
B={
 'strategy':'Твоя стратегия выбора',
 'childhood':'Истории одного детства',
 'dialog':'Кто сейчас выбирает',
 'bg':'Ведущее фоновое состояние',
 'betray':'Круг тени и опоры',
 'values':'Система ценностей',
 'benefit':'Вторичные выгоды',
 'summary':'Личная карта пути',
 'default':'Итог пройденного шага',
}
out='/workspace/alchemist_tg_bot/media'
for k,t in B.items():
    T=t.upper()
    size = 74 if len(T)<=24 else 72
    eye = '✦ &nbsp;ИТОГ&nbsp; ✦' if k=='summary' else '✦ &nbsp;РЕЗУЛЬТАТ ТЕСТА&nbsp; ✦'
    html=f'''<html><head><meta charset="utf-8"><style>
@font-face{{font-family:CG;src:url("file://{CG}");font-weight:100 900}}
@font-face{{font-family:MR;src:url("file://{MR}");font-weight:100 900}}
@page{{size:1280px 360px;margin:0}}
html,body{{margin:0;width:1280px;height:360px}}
.bg{{position:relative;width:1280px;height:360px;overflow:hidden;
 background: radial-gradient(ellipse 60% 90% at 50% 110%, rgba(214,140,52,.42) 0%, rgba(150,90,30,.16) 40%, rgba(0,0,0,0) 75%),
 radial-gradient(ellipse 90% 120% at 50% 45%, #2a1f13 0%, #1c1610 55%, #120e0a 100%);}}
.f1{{position:absolute;left:22px;top:22px;right:22px;bottom:22px;border:2px solid #c99a49;border-radius:6px}}
.f2{{position:absolute;left:32px;top:32px;right:32px;bottom:32px;border:1px solid #7a5a26;border-radius:4px}}
.c{{position:absolute;width:18px;height:18px;border-color:#e2b866;border-style:solid}}
.tl{{left:27px;top:27px;border-width:3px 0 0 3px}} .tr{{right:27px;top:27px;border-width:3px 3px 0 0}}
.bl{{left:27px;bottom:27px;border-width:0 0 3px 3px}} .br{{right:27px;bottom:27px;border-width:0 3px 3px 0}}
.wrap{{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center}}
.eye{{font-family:MR;font-weight:700;font-size:27px;letter-spacing:9px;color:#d9a955;margin-bottom:14px;padding-left:9px}}
.title{{font-family:CG;font-weight:700;font-size:{size}px;letter-spacing:4px;color:#f6e6c2;line-height:1;text-shadow:0 2px 14px rgba(0,0,0,.6);padding-left:5px}}
.orn{{display:flex;align-items:center;gap:18px;margin-top:22px}}
.ln{{width:190px;height:1px;background:linear-gradient(90deg,rgba(201,154,73,0),#c99a49)}}
.ln.r{{background:linear-gradient(90deg,#c99a49,rgba(201,154,73,0))}}
.st{{color:#e2b866;font-size:26px;font-family:CG}}
</style></head><body><div class="bg"><div class="f1"></div><div class="f2"></div><div class="c tl"></div><div class="c tr"></div><div class="c bl"></div><div class="c br"></div>
<div class="wrap"><div class="eye">{eye}</div><div class="title">{T}</div><div class="orn"><div class="ln"></div><div class="st">✦</div><div class="ln r"></div></div></div></div></body></html>'''
    open(f'{k}.html','w').write(html)
    weasyprint.HTML(f'{k}.html').write_pdf(f'{k}.pdf')
    subprocess.run(['pdftoppm','-r','96','-jpeg','-jpegopt','quality=93','-singlefile',f'{k}.pdf',f'{out}/res_banner_{k}'],check=True)
print('ok')
