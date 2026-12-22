# Nier: YoRHa Edition - Home Assistant theme

![Light theme screenshot](docs/light.jpg)
![Dark theme screenshot](docs/dark.jpg)

A Home Assistant theme in the NieR: Automata UI design system canon:
sand-and-stone palette, background grid, square shapes (border radius 0
everywhere), gradient-swap buttons with hover stripes, quiet list rows,
inverted tabs, switches and radios. Light and dark modes supported.

## Contents

- `themes/nier_yorha.yaml` - theme (palette, card-mod blocks, grid,
  sidebar)
- `www/yorha-inject.js` - style injector: styles the shadow DOM of
  HA 2026.x components (buttons, lists, tabs, switches, radios,
  toasts, input fields, media browser, radius cleanup)
- `www/fonts-ha.js` - font module: registers fonts and typesets
  headings
- `www/fonts/` - bundled fonts

## Requirements

- Home Assistant 2026.11+ (tested on 2026.11.1)
- card-mod NOT required

## Known limitations

- card-mod not required (the injector replaces its delivery channel)
- Integration icons in the media browser are replaced with mdi glyphs
  (the `BRAND_ICONS` map in `yorha-inject.js` - feel free to edit)
- Styling delay up to ~150 ms on complex pages

## Font licenses

- Manrope - SIL Open Font License
- BreeSerif - SIL Open Font License
- AngelicAgrippa - SIL Open Font License
- The itc-benguiat-book-v2.ttf file contains the Bree Serif font
  (SIL OFL) under a theme-compatible name. If you own a licensed
  ITC Benguiat - simply replace the file keeping the name; the
  "Benguiat YT" family will pick it up automatically.

## Installation

### Marketplace

[![Open your Home Assistant instance and add repository.](https://my.home-assistant.io/badges/marketplace_repository.svg)](https://my.home-assistant.io/redirect/marketplace_repository/?owner=kainsamara&repository=ha-theme-nier-yorha&category=theme)

Search for "Nier YoRHa" in the Marketplace and press Install.

IMPORTANT: the marketplace installs the theme file only. For the full
look (buttons, grid, fonts) steps 2-3 of the manual install are
mandatory - copy `www/` and add `extra_module_url`.

### Manual

1. Copy `themes/nier_yorha.yaml` to `<config>/themes/`
2. Copy the contents of `www/` (including the `fonts` folder) to
   `<config>/www/`
3. Add to `configuration.yaml`:

```yaml
frontend:
  themes: !include_dir_merge_named themes
  extra_module_url:
    - /local/fonts-ha.js?v=1
    - /local/yorha-inject.js?v=1
```

4. Restart Home Assistant
5. Profile -> Theme -> "Nier: YoRHa Edition"

### HACS

Add this repository as a Theme (Custom repositories). HACS will
install the theme files, but steps 2-3 (modules and fonts) must be
done manually - HACS does not deploy www/ contents.

## Update

Overwrite the files, bump `?v=N` in `extra_module_url`, restart HA.

## Rollback / disable

Switch the theme in your profile. To fully remove - delete the module
lines from `configuration.yaml` and the theme files.

---

# Русский / Russian

Тема оформления в каноне NieR Automata: песочная палитра, фоновая сетка,
квадратные формы (радиус 0 везде), канонические кнопки с hover-полосами,
тихие строки списков, инверсные вкладки, свичи и радиокнопки. Поддержка
светлого и темного режимов.

## Состав

- `themes/nier_yorha.yaml` - тема (палитра, card-mod блоки, сетка, сайдбар)
- `www/yorha-inject.js` - инжектор стилей: стилизация shadow DOM
  компонентов HA 2026.x (кнопки, списки, вкладки, свичи, радио, тосты,
  поля ввода, медиабраузер, радиус-зачистка)
- `www/fonts-ha.js` - шрифтовой модуль: регистрирует шрифты и
  типографирует заголовки
- `www/fonts/` - шрифты в комплекте

## Требования

- Home Assistant 2026.11+ (проверено на 2026.11.1)
- card-mod НЕ требуется

## Установка (ручная)

1. Скопируйте `themes/nier_yorha.yaml` в `<config>/themes/`
2. Скопируйте содержимое `www/` (включая папку `fonts`) в `<config>/www/`
3. Добавьте в `configuration.yaml`:

```yaml
frontend:
  themes: !include_dir_merge_named themes
  extra_module_url:
    - /local/fonts-ha.js?v=1
    - /local/yorha-inject.js?v=1
```

4. Перезагрузите Home Assistant
5. Профиль -> Тема -> "Nier: YoRHa Edition"

## Установка через маркетплейс HA

[![Open your Home Assistant instance and add repository.](https://my.home-assistant.io/badges/marketplace_repository.svg)](https://my.home-assistant.io/redirect/marketplace_repository/?owner=kainsamara&repository=ha-theme-nier-yorha&category=theme)

Найдите "Nier YoRHa" в Marketplace и нажмите Install.

ВАЖНО: маркетплейс устанавливает только файл темы. Для полного
оформления (кнопки, сетка, шрифты) обязательны шаги 2-3 из ручной
установки - скопировать `www/` и добавить `extra_module_url`.

## Установка через HACS

Добавьте этот репозиторий как Theme (Custom repositories). Файлы темы
HACS установит сам, но шаги 2-3 (модули и шрифты) выполните вручную -
HACS не раскладывает содержимое www/.

## Обновление

Перезапишите файлы, поднимите номер `?v=N` в `extra_module_url`,
перезагрузите HA.

## Откат / выключение

Смените тему в профиле. Для полного удаления - удалите строки модулей
из `configuration.yaml` и файлы темы.

## Известные ограничения

- card-mod не требуется (инжектор заменяет его канал доставки)
- Иконки интеграций в медиабраузере заменяются на mdi-глифы (маппинг
  `BRAND_ICONS` в `yorha-inject.js` - можно править под себя)
- Задержка стилизации до ~150 мс на сложных страницах

## Лицензии шрифтов

- Manrope - SIL Open Font License
- BreeSerif - SIL Open Font License
- AngelicAgrippa - SIL Open Font License
- Файл itc-benguiat-book-v2.ttf содержит шрифт Bree Serif (SIL OFL)
  под именем, совместимым с темой. Если у вас есть лицензионный
  ITC Benguiat - просто замените файл, сохранив имя; семейство
  "Benguiat YT" подхватит его автоматически.