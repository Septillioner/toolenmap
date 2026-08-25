# ToolenMap UI tutarsızlıkları

**Tarih:** 2026-08-25  
**Tür:** Yalnızca denetim (audit). Kod değişikliği yok. Commit yok. Test yok.

Üç denetim birleştirildi: harita kromu (toolbar / dropup / HUD), paneller / kenar çubuğu, tema tokenları. Çakışan ID’ler tek satırda toplandı; benzersiz maddeler düşürülmedi. Beklenen davranış, aynı HUD ailesindeki yüzeylerin aynı tarifi kullanmasıdır.

Kaynak dosyalar: `frontend/src/components/Map/ThreeScene/ui/toolbarStyles.ts`, `frontend/src/index.css`, `frontend/src/components/UI/DraggablePanel.css`, `frontend/src/config.ts`.

---

## 1. Özet — birleşik kritik 5

| # | Sorun | Kanıt (özet) | Beklenen tutarlı davranış |
|---|--------|--------------|---------------------------|
| **K1** | İki stil sistemi + üç panel ailesi | Arama: `DraggablePanel.css` + `--hud-*`. Geri kalan HUD: JS `HUD_COLORS` / `hudStripStyle`. Kabuklar: `SatelliteInfo`, `DockedPanel`, `DraggablePanel`. | Tek token kaynağı; tek panel kabuğu (cam, gölge, padding, kapatma). |
| **K2** | Hover ve seçili görünüm birden fazla tarife bölünmüş | Hover yalnızca toolbar şeridinde (`SURFACE_HOVER`). Seçili: şerit (accent kenar + ikon), dropup (2px + fill + beyaz yazı), arama (fill + accent yazı), radar (yalnız accent yazı), sidebar (fill, kenarsız). | Tek hover; tek seçili/açık tarifi. |
| **K3** | Dropup yığılma ve viewport clamp | Layers / Shortcuts, Radar HUD açıkken `stackOffsetPx` ile yükselir. Tools / Color tetikte yapışır ve HUD’u örter. Viewport clamp yalnız Tools. | Tüm dropup’lar aynı yığılma kuralı + aynı clamp. |
| **K4** | Kapatma / başlık / aksiyon üç dil | Lucide X 14 vs 16; `×` 18px opacity 0.6; `ToolHud` kapatmasız. Aksiyon yükseklik: 32 / 24 / padding+2. | Tek kapatma ikonu ve tek aksiyon boyutu. |
| **K5** | Durum, dil, hata, sayı | Toolbar pressed anlamı Color/Tools ≠ Layers; Home pending = seçili. Loading TR vs operatör EN. Hata/boş/retry dağınık; URL `sat` sessiz. Sayı biçimleri yüzeyden yüzeye değişir. | Pressed = tek anlam; tek dil; tek hata/boş tarifi; tek sayı biçimi. |

---

## 2. Stil mimarisi

Dört ayrı kaynak aynı HUD’u boyar. Arama paneli A+B kullanır; toolbar / dropup / kart / dock / saat / kredi C kullanır; sahne halkaları D kullanır.

| Kaynak | Dosyalar | Ne boyar | Gerçek kullanım |
|--------|----------|----------|-----------------|
| **A** | `frontend/src/components/Map/ThreeScene/ui/toolbarStyles.ts` | `HUD_COLORS`, `HUD_FONT`, `TOOLBAR`, `DROPUP`, `hudStripStyle`, `stripButtonStyle`, `dropupButtonStyle`, `hudInputStyle` | Toolbar, dropup, legend, Tool HUD, saat, lat/lng chip, `SatelliteInfo`, dock, kredi şeridi |
| **B** | `frontend/src/index.css` `:root` `--hud-*` | Accent, surface, border, blur, font, scrollbar, search ölçü/z | Fiilen yalnız `DraggablePanel.css` + `.hud-focusable:focus-visible` + scrollbar |
| **C** | `frontend/src/config.ts` | Sahne renkleri (`SATELLITE.SELECTED_RING_COLOR`, `ORBIT.SELECTED_COLOR`, `EARTH_BLACK_CHANNEL_MAX`) | Globe / nokta / yörünge; HUD ile senkron değil |
| **D** | İzole kopyalar | `frontend/index.html` spinner, `frontend/src/components/UI/LoadingScreen.css` `--app-loading-*`, `frontend/src/components/Map/ThreeScene/index.tsx` köşe watermark | Boot overlay + sol üst marka; A/B ile kopya hex |

A ve B aynı hex’leri tekrar eder (`#4db2ff`, `rgba(20, 20, 30, 0.9)`, blur 16) ama gölge / padding / kapatma / hover A≠B. `HUD_COLORS.SURFACE` ≡ `SURFACE_SOLID` (ikisi de `rgba(20, 20, 30, 0.9)`); `hudStripStyle(solid)` yalnızca kenar ve gölgeyi değiştirir.

Ölü / kullanılmayan: `HUD_LOADING` (`LoadingScreen` kendi CSS’ini kullanır), `HUD_FOCUS` (odak halkası CSS’te), `HUD_FONT.MUTED_OPACITY`. `frontend/src/main.tsx` yalnız `index.css` import eder; `App.css` yok.

---

## 3. Yüksek

| ID | Konu | Konum | Kanıt | Beklenen |
|----|------|-------|-------|----------|
| **Y1** (H1, P6, P8) | Cam cam değil: padding / gölge / kapatma | `DraggablePanel.css`; `toolbarStyles.ts` `hudStripStyle`; `SatelliteInfo.tsx`; `ToolHud.tsx`; `DockedPanel.tsx` | Arama header `12px 15px`, içerik `15px`, gölge `0 10px 40px`, X 16px CSS hover. `hudStripStyle(true)` gölge `0 8px 32px`. Kart padding 12. ToolHud `8/12`. Dock header `10/12`, X 14px, hover yok. | Tek cam tarifi: padding, gölge, header, kapatma. |
| **Y2** (H2, P14, L12) | Hover yalnız şeritte | `MapToolbar.tsx` `ToolbarIconButton`; `dropupButtonStyle`; `LayerPanel.tsx`; `ToolsDropup.tsx`; `ColorModeDropup.tsx`; `DockedPanel.tsx` tab; `toolHudChrome.ts` `toolHudRowButtonStyle`; `AttributionStrip.tsx`; `SatelliteGroupSidebar.tsx` recipe/row | `onMouseEnter` → `SURFACE_HOVER`. Dropup, dock tab, recipe chip, radar satırı, kredi linki: hover yok. Arama satırı CSS `:hover`. | Tüm tıklanabilir HUD öğelerinde aynı hover. |
| **Y3** (H3, C3) | Tools/Color vs Layers/Shortcuts yığılma | `MapToolbar.tsx`; `toolbarStyles.ts` `dropupAboveTriggerStyle`, `dropupAboveStripStyle`, `toolHudStackOffsetPx` | `stackOffsetPx` yalnız `LayerPanel` ve `ShortcutsPopover`. Tools: `dropupAboveTriggerStyle()` offsetsiz. Color sarmalayıcı aynı. API `dropupAboveTriggerStyle(stackOffsetPx)` var, çağrılmıyor. | HUD açıkken tüm menüler aynı offset; tetik üstü menüler HUD’u örtmez. |
| **Y4** (H4, P13) | Seçili / açık üç (beş) tarifi | `stripButtonStyle`; `dropupButtonStyle`; `DraggablePanel.css` `.is-selected`; `toolHudChrome.ts`; `SatelliteGroupSidebar.tsx` `GroupRow` | Şerit: `SURFACE_ACTIVE` + 1px accent + accent ikon. Dropup: `ACCENT_FILL` + 2px accent + `TEXT` (beyaz). Arama: accent fill + accent yazı. Radar: yalnız accent yazı. Sidebar: `HEADER_FILL`, kenar yok; checkbox accent. | Tek selected/open tarifi. |
| **Y5** (H5, K4, P-C2) | Kapatma affordance | `SatelliteInfo.tsx`; `DockedPanel.tsx`; `DraggablePanel.tsx`; `ToolHud.tsx` | Kart: `×` 18px, opacity 0.6, `aria-label="Close satellite info"`, JS opacity hover. Dock: Lucide `X` 14, aria/title/hover yok. Arama: Lucide `X` 16, CSS hover, `hud-focusable` yok, aria yok. ToolHud: kapatma yok (yalnız sürükleme sapı). | Tek kapatma kontrolü; ToolHud’da da kapatma veya açık gerekçe. |
| **Y6** (P-C1) | Üç panel ailesi | `SatelliteInfo.tsx`; `DockedPanel.tsx`; `DraggablePanel.tsx` + `.css` | Kart: JS `hudStripStyle(true)`, sol üst, 260–360px, tüm kart kayar. Dock: sağ kenar tab+panel, 240px, iç içe kaydırma. Arama: CSS sınıfı, üst orta 320px, `react-draggable`. | Tek panel primitive (kabuk + header + kapat + gövde). |
| **Y7** (P-C3, M16, P22) | Dil kırılması | `LoadingScreen.tsx` / `index.html`; `SatelliteInfo.tsx`; `MapToolbar.tsx`; `AttributionStrip.tsx` | Loading fazı `Sahne` / `Katalog` (TR). Operatör HUD İngilizce (`Focus`, `Search satellites`, `Map configuration`). Kredi: `powered by` (küçük) vs `Authored by` (Title). `index.html` `aria-label="Loading"` + status `Sahne`. | Tek locale (veya tüm krom çevrilmiş). |
| **Y8** (P-C4, P19, M10) | Hata / boş / retry dağınık | `App.tsx`; `SatelliteGroupSidebar.tsx`; `RadarHud.tsx` | Arama: `Failed to load satellites.` + Retry (`hudInputStyle` buton). Sidebar: `Load failed` / `Groups failed` + küçük Retry (radius 4). URL `GET /satellite/get` başarısız: `console.error` + `satFetchFailed`, kullanıcıya mesaj yok. Grup filtresi eşleşmezse boş state yok. Radar: `No satellites in range` / `Press Home or Set radar target`. | Tek hata şeridi + Retry; URL sat hatası görünür; filtre boş state. |
| **Y9** (P-C5, P23) | Sayı biçimleri | `SatelliteInfo.tsx`; `index.tsx` (chip); `observerLocation.ts`; `toolHudChrome.ts`; `RadarHud.tsx`; `viewUrl.ts` | Lat/lng kart ve chip 4 ondalık; URL kamera 5. Radar Az/El 0 ondalık. Menzil: &lt;10 km 1 ondalık, üstü tam km. Kart irtifa 1 ondalık, hız 2, periyot 1. TLE eğim 4 / eksantriklik 7 / mean motion 8. Radar pass `now · N°`. | HUD’da tek derece/km kuralları (URL ayrı, belgelenmiş). |
| **Y10** (C5, M1, M2) | Toolbar pressed anlamı | `MapToolbar.tsx` | Color: `isColorOpen \|\| colorMode !== default`. Tools: `isToolsOpen \|\| isToolActive`. Layers: yalnız `isLayersOpen`. Home: `isHomePending` aynı pressed stil. Search: panel açık. Follow / orbits: durum açık. | Menü açık ≠ “non-default seçili”; pending ≠ selected. |
| **Y11** (P11, P12, P25) | Aksiyon buton aileleri | `SatelliteInfo.tsx`; `toolHudChrome.ts` `toolHudActionButtonStyle`; `SatelliteGroupSidebar.tsx` recipe | Kart: Focus / Set radar → dolu `CardActionButton` (accent fill, 600). Copy view / TLE → metin link (şeffaf, accent, 600). Radar: `Set as My Location` tam genişlik 24px, `HEADER_FILL`, dolu değil. Focus görünür sette değilken disabled; Set radar kart varken etkin. | Birincil / ikincil / metin hiyerarşisi tek tarif; disabled kuralı aynı. |
| **Y12** (P15, P16) | Kaydırma ve z-index çarpışması | `SatelliteInfo.tsx`; `DockedPanel.tsx`; `DraggablePanel.css`; `App.tsx`; `toolbarStyles.ts` `HUD_STACK` | Kart: tüm panel `overflowY: auto`, `maxHeight 40vh`. Dock: panel 40vh (280–480) + iç liste ayrı kayar. Arama: `.panel-content` 400 + liste 300. z: Loading 2000, Search 1100, Toolbar 1001, Tool HUD/saat/kart/chip 1000, dock 900, watermark+kredi 500, dropup 1. ~1024px’de kart (sol üst) ile arama (üst orta) örtüşür. | Tek kaydırma modeli; z katmanları belgelenmiş ve çakışmasız. |
| **Y13** (P7) | Genişlik tarifi yok | `HUD_SEARCH.WIDTH_PX` 320; `HUD_DOCK.PANEL_WIDTH_OPEN_PX` 240; `HUD_INFO` 260–360; `TOOL_HUD.WIDTH_PX` 300 (`CONFIG.TOOLS.HUD_WIDTH_PX`); `ShortcutsPopover` 240; legend 168/200 | Aynı “HUD kartı” ailesi beş farklı genişlikte. | Token’lı genişlik basamakları (ör. compact / panel / card). |
| **Y14** (M9, P18) | Arama satırları klavye/odak dışı | `App.tsx` `<li className="search-result-row">`; `DraggablePanel.css` | `li` tıklanır, `hud-focusable` yok, `role`/`tabIndex` yok. Sidebar `GroupRow` ve radar satırları `button.hud-focusable`. | Sonuçlar odaklanabilir düğme veya listbox. |

---

## 4. Orta

| ID | Konu | Konum | Kanıt | Beklenen |
|----|------|-------|-------|----------|
| **O1** (M3) | Viewport clamp yalnız Tools | `ToolsDropup.tsx` `viewportShiftForRect`; `LayerPanel.tsx`; `ColorModeDropup.tsx`; `ShortcutsPopover.tsx`; `MapToolbar.tsx` color wrapper | Tools `transform: translate(shift)`. Color/Layers/Shortcuts clamp yok. LayerPanel `maxWidth: calc(100vw - 48px)` wrap, clamp değil. | Tüm dropup’larda aynı clamp. |
| **O2** (M4, L4) | Aksiyon ölçüleri 32 / 24 / padding+2 | `DROPUP.BUTTON_HEIGHT_PX` 32; `TOOL_HUD.ACTION_BUTTON_HEIGHT_PX` 24; `RECIPE_BUTTON_HEIGHT_PX` 24; `SatelliteInfo` `ACTION_BUTTON_PADDING_Y_PX = DROPUP.GAP_PX + 2` (~24–28); spinner 28; checkbox 14 | Yükseklik ve yarıçap her yüzeyde icat. | 2–3 named size: strip 36, control 32, compact 24. |
| **O3** (M5) | Hover JS mutate vs CSS | `MapToolbar.tsx` `onMouseEnter/Leave` style.background; `SatelliteInfo` close opacity mutate; `DraggablePanel.css` `:hover` | Şerit hover React ile inline override; arama CSS. Active iken hover early-return. | Tek mekanizma (CSS tercih). |
| **O4** (M6) | Token çiftliği gölge | `index.css` kullanılmayan gölge; `DraggablePanel.css` `0 10px 40px`; `HUD_COLORS.SHADOW_DROPUP` `0 8px 32px`; `SHADOW_STRIP` `0 4px 12px` | Aynı “solid glass” iki gölge. | Tek shadow token. |
| **O5** (M7, P32) | `SURFACE` ≡ `SURFACE_SOLID` | `toolbarStyles.ts` 62–63 | İki isim, aynı `rgba(20, 20, 30, 0.9)`. `hudStripStyle(false)` şerit: `BORDER` + strip shadow. `true`: `BORDER_MUTED` + dropup shadow. | Ya gerçekten farklı opacities, ya tek isim. |
| **O6** (M8, P20, L8, L9) | Başlık / title case / mini-fiil | `ShortcutsPopover.tsx`; `ToolHud.tsx`; `SatelliteGroupSidebar.tsx` Presets; `App.tsx` `title="Search Satellites"` vs toolbar `Search satellites`; `DraggablePanel.css` header `0.9rem` / 500; kart `h3` 16/600 | Bölüm başlığı: 11px uppercase letter-spacing 1 (shortcuts, radar, presets) vs arama 0.9rem sentence/title vs kart 16/600 accent. Shortcuts effect: `select`, `coordinates`, `this list` (küçük fiil). | Tek section-title ve tek cümle stili. |
| **O7** (M11, P9, P10) | Input padding, type, placeholder | `hudInputStyle` `6px 8px`; `App.tsx` override `SEARCH_INPUT_PADDING_PX` 10, `type="text"`, `Name or NORAD ID...`; sidebar `type="search"`, `Filter groups`, override yok | Aynı `hudInputStyle` iki padding ve iki `type`. | Tek input tarifi; search type tutarlı. |
| **O8** (M12) | Toolbar nowrap, breakpoint yok | `hudStripStyle` `flexWrap: 'nowrap'`; `TOOLBAR` strip | Dar viewport’ta şerit taşar / çarpışır. Layer dropup wrap eder; şerit etmez. | Dar ekranda wrap veya overflow menü. |
| **O9** (M13) | `title` ≠ `aria-label` Follow / Orbits | `MapToolbar.tsx` | Follow: title `Stop following` iken `ariaLabel` hep `FOLLOW_BUTTON_TITLE`. Orbits: title Hide/Show, `ariaLabel` hep `Show orbits`. | title ve aria-label aynı dinamik metin. |
| **O10** (M14, L10) | Layers `aria-haspopup="menu"` ama `role="group"` | `MapToolbar.tsx` Layers butonu; `LayerPanel.tsx` kök `role="group"` | Tools dropup `role="menu"`. Layers panel grup. Son grup (grid) `aria-label` yok; Earth layer / Borders var. | haspopup, gerçek menü/dialog ile eşleşsin; her grup etiketli. |
| **O11** (M15) | POV tooltip kısa | `MapToolbar.tsx` `ORBIT_POV_TITLE = 'POV'` | Target/Globe uzun cümle (`Target-oriented (orbit around selection)`). POV yalnız `POV`. | Kardeş kamera düğmeleri aynı tooltip derinliği. |
| **O12** (P17) | Grup etiketi vs ölü `SATELLITE_GROUPS` | `SatelliteGroupSidebar.tsx` `formatCelestrakGroupLabel`; `types/earth.ts` `SATELLITE_GROUPS` | `gps-ops` → `Gps Ops`. Ölü dizi: `{ id: 'gps', label: 'GPS' }`. | Tek label tablosu; Title Case kuralı sabit. |
| **O13** (P21) | NORAD yazımı | `SatelliteInfo.tsx` `NORAD ID:`; `App.tsx` arama satırı ham sayı; `useRadar.ts` `MISSING_SATELLITE_LABEL = 'NORAD'` | Üç yüzey, üç yazım. | `NORAD` + id, tek format. |
| **O14** (P24) | Paylaşım kromu | `SatelliteInfo.tsx` Copy view; URL `viewUrl.ts` | Copy view metin link; panoya kopyalama geri bildirimi (`Copied` / `Copy failed`). Toolbar’da share yok. Kart birincil aksiyonlarla görsel olarak kopuk. | Paylaşım ya ikincil buton tarifinde ya belgelenmiş metin-link. |
| **O15** (P8) | Header kromu | `DraggablePanel.css` `.panel-header`; `DockedPanel.tsx`; `ToolHud.tsx` sap; `SatelliteInfo.tsx` header bloğu | Arama: grab + başlık + X, `12×15`, 0.9rem/500. Dock: `10×12`, 12px/500, X 14. ToolHud: sap 32px, uppercase 11, kapatmasız. Kart: isim 16/600 accent, alt NORAD, `×` 18. | Tek header satırı. |

---

## 5. Düşük

| ID | Konu | Konum | Kanıt | Beklenen |
|----|------|-------|-------|----------|
| **D1** (L1, P27) | `HUD_FOCUSABLE_CLASS` kopyası | `App.tsx`; `MapToolbar.tsx`; `DockedPanel.tsx`; `LayerPanel.tsx`; `AttributionStrip.tsx`; `SatelliteInfo.tsx`; `toolHudChrome.ts` (export); `SatelliteGroupSidebar.tsx` ham `'hud-focusable'`; `ToolsDropup.tsx` ham string | Aynı `'hud-focusable'` 7+ dosyada. | Tek export (`toolHudChrome` veya `toolbarStyles`). |
| **D2** (L2) | Dropup konum sahipliği | `MapToolbar.tsx`; `ToolsDropup.tsx`; `LayerPanel.tsx`; `ColorModeDropup.tsx`; `ShortcutsPopover.tsx` | Strip-üstü vs tetik-üstü; offset kimin uygulayacağı dağınık. Color wrapper `MapToolbar` içinde `dropupAboveTriggerStyle()`. | Konum tek helper, çağıran tek yer. |
| **D3** (L3) | Swatch token kopyası | `ColorModeDropup.tsx` `SWATCH_SIZE_PX` 8, `SWATCH_RADIUS_PX` 2; `HUD_LEGEND.SWATCH_*` aynı | Legend token’ı var; dropup kopyalar. | `HUD_LEGEND` kullan. |
| **D4** (L4, P26) | Sihirli padding `+N` | `ColorScaleLegend.tsx` `DROPUP.PADDING_PX + 2` / `+ 6`; `SatelliteInfo` `DROPUP.PADDING_PX + 4`, `GAP_PX + 2`, `BUTTON_PADDING_X_PX + 4`; `DockedPanel` `CLOSE_HIT_PADDING_PX` 2 | Named size yerine aritmetik. | Named padding token. |
| **D5** (L5) | Globe ikonu iki anlam | `MapToolbar.tsx` CameraOrbitMode Globe; `LayerPanel.tsx` `layerIcon` 8K/4K = `Globe` | Aynı Lucide `Globe`: yörünge modu vs dünya katmanı. | Katman için ayrı ikon veya etiket. |
| **D6** (L6) | Saat vs koordinat chip | `Clock.tsx`; `index.tsx` coord chip | İkisi `hudStripStyle(true)`, sağ alt. Saat: accent, 13px, 600. Chip: `TEXT`, 12px. Chip, Tool HUD veya kart açıkken gizlenir; saat kalır. | Kardeş chip’ler aynı tipografi; gizleme kuralı belgelenmiş. |
| **D7** (L7) | `LAT \| LNG` vs `Latitude` | `index.tsx` chip; `SatelliteInfo.tsx` `InfoRow label="Latitude"`; `observerLocation.ts` `lat°, lng°`; `RadarHud` `Home - … \| Sat - …` | Kısa etiket vs tam kelime vs `formatObserverCoordinates`. | HUD’da tek koordinat dizgisi. |
| **D8** (L11) | Dock tab erişilebilirlik | `DockedPanel.tsx` tab `<button title>` | `aria-expanded` yok; kapatma butonunda aria yok. Açıkken tab accent renk. | `aria-expanded` + kapatma `aria-label`. |
| **D9** (L13) | Beyaz üç yazım | `HUD_COLORS.TEXT` `'white'`; `--hud-text: #ffffff`; `:root color: rgba(255,255,255,0.87)`; sidebar Check `color="white"`; `ColorScaleLegend` `MARKER_COLOR rgba(255,255,255,0.9)` | Aynı “beyaz” dört literal. | Tek text token. |
| **D10** (L14) | Transition string kopyası | `toolbarStyles.ts` `STRIP_TRANSITION = 'all 0.2s ease'` (dosya-içi); `DockedPanel` tab `all 0.2s ease`, panel `width 0.25s ease`; `DraggablePanel.css` close `all 0.2s` | 0.2 vs 0.25; `all` vs `width`. | Tek motion token. |
| **D11** (L15, P30) | Recipe vs dropup idle kenar | `SatelliteGroupSidebar` recipe: idle `HEADER_FILL` + `BORDER` 1px, radius 6, h 24. `dropupButtonStyle(false)`: transparent bg + transparent 1px border, h 32, radius 8 | Aynı “chip/segment” iki idle. | Idle/active tek chip tarifi. |
| **D12** (P28) | Watermark vs loading markası | `index.tsx` sol üst `ToolenMap` 0.9rem / 300 / `rgba(255,255,255,0.45)`; `LoadingScreen.css` marka 1rem / 300 / 0.7; `AttributionStrip` sağ üst cam kredi | Üç marka yüzeyi. Watermark kart açıkken gizlenir; kredi kalır. İkisi de z 500. | Tek kalıcı marka (kredi veya watermark, ikisi değil). |
| **D13** (P29) | Pass hint yalnız RadarHud | `RadarHud.tsx`; `useStationsPassHint.ts` | ISS sonraki geçiş yalnız radar listesinde. Kart / arama / sidebar yok. | Bilinçli ise belgele; değilse kartta da aynı satır. |
| **D14** (P31) | Arama sayı kopyası | `App.tsx` `Showing ${shownCount} of ${matchCount} (max ${SEARCH_RESULT_LIMIT})` | Sidebar `${n} satellites` / `Loading... N shown`. Biçim ve dil farklı. | Tek “N shown of M” kalıbı. |
| **D15** | `ERROR` rengi tek tüketici | `HUD_COLORS.ERROR` `#ffb4a2`; `SatelliteGroupSidebar` `StatusStrip` | Arama hatası `TEXT_MUTED` + metin. Sidebar hata accent-coral. | Hata rengi tüm hata satırlarında. |

---

## 6. Token / değer çatışmaları

### 6.1 Renk

| Token / literal | Değer | Kopyalar |
|-----------------|-------|----------|
| Accent | `#4db2ff` | `HUD_COLORS.ACCENT`; `--hud-accent`; `LoadingScreen.css` `--app-loading-accent`; `index.html` spinner `border-top-color`; `config.ts` `SATELLITE.SELECTED_RING_COLOR` `0x4db2ff`; `ORBIT.SELECTED_COLOR` `0x4db2ff` (6 kopya) |
| Accent fill | `rgba(77, 178, 255, 0.3)` | `HUD_COLORS.ACCENT_FILL`; `--hud-accent-fill` |
| Surface | `rgba(20, 20, 30, 0.9)` | `SURFACE` ≡ `SURFACE_SOLID`; `--hud-surface-solid` |
| Text | `'white'` vs `#ffffff` vs `rgba(255,255,255,0.87)` | `HUD_COLORS.TEXT`; `--hud-text`; `:root color` |
| Text muted | `0.7` vs leftover watermark `0.45` | `TEXT_MUTED`; `WATERMARK_COLOR` |
| Text dim | `0.55` | `TEXT_DIM`; loading status `rgba(255,255,255,0.55)` |
| Error | `#ffb4a2` | Yalnız sidebar |
| Legend marker | `rgba(255,255,255,0.9)` | `ColorScaleLegend.tsx` `MARKER_COLOR` |
| Black layer | PMAP `#202020` vs kod `EARTH_BLACK_CHANNEL_MAX` `0x12` → `#121212` | `PMAP.md` Earth tablosu / `BLACK_MAX_BRIGHTNESS`; `config.ts` |

### 6.2 Cam (glass)

Tüm HUD arka planı opacity **0.9**, blur **16px**. Kenar ve gölge ayrılır:

| Yüzey | Kenar | Gölge |
|-------|-------|-------|
| Toolbar şerit (`hudStripStyle(false)`) | `BORDER` 0.15 | `0 4px 12px` |
| Solid HUD (`hudStripStyle(true)`) | `BORDER_MUTED` 0.1 | `0 8px 32px` |
| Arama (`DraggablePanel.css`) | `--hud-border` 0.15 | `0 10px 40px` |
| Dock tab (kapalı) | `BORDER_MUTED` | gölge yok |
| Dock panel (açık) | `BORDER` | `SHADOW_DROPUP` |

### 6.3 Yükseklik / yarıçap / boşluk

| Ölçü | Değerler |
|------|----------|
| Kontrol yüksekliği | Toolbar 36; dropup 32; Tool HUD sap 32; aksiyon 24; recipe 24; spinner 28; kart aksiyon padding-türev ~24–28; checkbox 14×14 r=3 |
| Padding | Arama içerik 15, header 12×15; dock header 10×12; ToolHud 8/12; kart 12; legend `PADDING+2` / `+6`; chip/saat 8×12 |
| Yarıçap | HUD 8–12; sidebar satır 6; retry 4; checkbox 3; legend swatch 2 |
| Kapatma ikonu | Dock 14; arama 16; kart 18 |
| Max yükseklik | Arama iç liste 300 + `.panel-content` 400; dock 40vh / 280–480; kart 40vh |
| Geçiş | Toolbar 0.2s; dock panel 0.25s |

### 6.4 Font

| Kaynak | Yığın / boyut |
|--------|----------------|
| `HUD_FONT.FAMILY` | `Inter, system-ui, sans-serif` — `@font-face` yok; sistem fallback |
| `:root` | `Inter, system-ui, Avenir, Helvetica, Arial, sans-serif` |
| Sayı | `HUD_FONT.NUMERIC` (ui-monospace…). Arama NORAD: Inter + `tabular-nums` (monospace değil) |
| Radar halka etiketi | `createRadarMesh.ts` `RING_LABEL_FONT_FAMILY` string kopyası (NUMERIC ile aynı yığın) |
| Boyutlar | 11 title, 12 body, 10 small, 13 time/name; kart header 16/600; arama header 0.9rem; watermark 0.9rem/300; loading brand 1rem/300 |

### 6.5 z-index

| Katman | Değer | Dosya |
|--------|-------|-------|
| Loading | 2000 | `LoadingScreen.css` / `index.html` |
| Arama | 1100 | `--hud-search-z` / `HUD_STACK.SEARCH_Z_INDEX` (CSS; JS stack aramada kullanılmıyor) |
| Toolbar | 1001 | `TOOLBAR.Z_INDEX` |
| Tool HUD / saat / kart / coord | 1000 | `HUD_STACK` |
| Grup dock | 900 | `DOCK_Z_INDEX` |
| Watermark + Attribution | 500 | `WATERMARK_Z_INDEX` |
| FOV isim çemberi | 200 | `FOV_NAME_CIRCLE_Z_INDEX` |
| Dropup (şerit içi) | 1 | `DROPUP_Z_INDEX` (toolbar 1001 sayesinde tıklanır) |

---

## 7. Kök nedenler

1. **Token kaynağı ikiye bölündü.** Arama `DraggablePanel` CSS değişkenleriyle doğdu; toolbar JS nesnelerine taşındı. `--hud-*` ve `HUD_COLORS` aynı hex’i kopyalar ama padding/gölge/hover senkron değil. `index.css` değişkenlerinin çoğu ölü.

2. **Panel primitive yok.** Kart, dock ve draggable üç ayrı kabuk. Header, kapatma, kaydırma, genişlik, z-index her seferinde yeniden icat edildi.

3. **“Pressed / selected / open / pending” tek görsel dile bağlandı.** `stripButtonStyle(active)` hem menü açık, hem non-default mod, hem Home geolocation pending için kullanılıyor. Dropup ve arama kendi selected tarifini yazdı.

4. **Yığılma API’si yarım bağlandı.** `dropupAboveTriggerStyle(stackOffsetPx)` ve `toolHudStackOffsetPx` var; Layers/Shortcuts strip-üstü offset alıyor, Tools/Color tetik-üstü offsetsiz. Clamp yalnız ToolsDropup’ta.

5. **Kopyala-yapıştır krom.** `HUD_FOCUSABLE_CLASS`, transition string, swatch 8/2, accent hex, NUMERIC font yığını, padding `+N`. Yeni yüzey token’ı import etmek yerine literal kopyalıyor.

6. **Locale ve kopya disiplini yok.** Boot TR (`Sahne`), operatör EN, kredi `powered by` / `Authored by`, grup `Gps Ops` vs ölü `GPS`.

7. **Hata yüzeyi ürün kararı değil, dosya kararı.** Arama Retry input-görünümlü; sidebar mini buton; URL sat fetch sessiz; filtre boş state yok.

8. **Sahne rengi HUD’dan kopyalandı, dokümantasyon sapması.** Accent `0x4db2ff` HUD ile bilinçli eşleşebilir; black layer PMAP `#202020` iken kod `#121212`.

---

## 8. Önerilen düzeltme sırası

Uygulama yok; sıra yalnızca öncelik.

1. **Tek token kaynağı.** `HUD_COLORS` / `HUD_FONT` / gölge / yarıçap’ı kanonik yap; `DraggablePanel.css` bu token’lara bağlansın veya arama JS `hudStripStyle`’a geçsin. `--hud-*` ya gerçekten kullanılsın ya silinsin. Accent tek yerde.

2. **Tek panel kabuğu.** Header + kapatma (Lucide X, aria, hover) + gövde kaydırma. `SatelliteInfo`, dock, arama, ToolHud bu kabuğu kullansın. ToolHud kapatma veya “kapatma yok” kararı bilinçli olsun.

3. **Tek etkileşim tarifi.** Hover (CSS). Selected/open (bir fill + bir kenar). Pressed anlamını ayır: menü açık, non-default, pending.

4. **Dropup yığılma.** Tüm menüler aynı helper: HUD açıkken offset, viewport clamp. Kullanılmayan `stackOffsetPx` parametresi bağlansın veya silinsin.

5. **Aksiyon ve input.** 32 / 24 named; birincil vs metin-link. Input tek padding ve `type`. Retry tek buton.

6. **Durum kopyası.** Tek locale. URL sat hata UI. Filtre boş state. Sayı biçimi (derece 4 HUD / 0 radar, km kuralları) tek helper.

7. **Temizlik.** `HUD_FOCUSABLE_CLASS` tek export; `SURFACE`/`SURFACE_SOLID`; `HUD_LOADING` / `HUD_FOCUS` / `MUTED_OPACITY`; `SATELLITE_GROUPS` ölü dizi; `RING_LABEL_FONT_FAMILY` kopyası; watermark vs `AttributionStrip`; PMAP black `#202020` vs kod `#121212` hizası.

8. **Dar viewport ve z-index.** Toolbar wrap; kart/arama örtüşmesi (~1024px).

---

## 9. Kapsam dışı (bilinçli sahne kararları)

Bunlar HUD tutarsızlığı değil; sahne / ürün kararı. Bu raporda “düzelt” denmez.

| Karar | Neden kapsam dışı |
|-------|-------------------|
| Hover isim sprite cam HUD değil | `useHoverNameLabel` sahne `Sprite`, `#ffffff`, glass yok — FOV isim önizlemesi |
| Radar halka yeşili vs UI accent mavi | `config.ts` / `createRadarMesh.ts` `RING_COLOR` `#00cc44`; HUD accent `#4db2ff`. Yorum: globe ring ≠ HUD |
| Seçili yörünge / halka accent | Sahne `0x4db2ff` HUD accent ile eşleşebilir; kopya sayısı HUD sorunu, renk seçimi sahne |
| FOV isim çemberi z 200 | Overlay, pointer-events none; toolbar cam değil |
| Radar Az/El 0 ondalık | `LOOK_ANGLE_DECIMALS` 0 — ürün hassasiyeti; tutarsızlık ancak diğer HUD açıları farklı basınca |
| Pass hint yalnız radar | Ürün kapsamı olabilir (D13); bilinçli ise dokümante et |
| Inter `@font-face` yok | Sistem fallback; tutarsızlık `:root`’un Avenir eklemesi (font tablosu) |

---

*Bu dosya 2026-08-25 birleşik denetim kaydıdır. Uygulama veya commit içermez.*
