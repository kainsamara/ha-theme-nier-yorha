# Nier: YoRHa Edition - тема Home Assistant

<!-- скриншот сюда -->
![Скриншот светлой темы](docs/light.jpg)
![Скриншот тёмной темы](docs/dark.jpg)

Примечание: для попадания в каталог маркетплейса обязательны реальные
скриншоты обоих режимов (сейчас плейсхолдеры - вставьте свои файлы
`docs/light.jpg` и `docs/dark.jpg`).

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

[![Open your Home Assistant instance and add repository.](https://my.home-assistant.io/badges/marketplace_repository.svg)](https://my.home-assistant.io/redirect/marketplace_repository/?repository=ha-theme-nier-yorha&category=theme)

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
- ITC Benguiat - коммерческий шрифт,  в репозиторий включен свободный аналог `BreeSerif` оригинальный шрифт можно приобрести на [paratype.ru](https://www.paratype.ru/catalog/font/pt/itc-benguiat) или найти в другом источнике и заменить файл `itc-benguiat-book-v2.ttf` в `/www/fonts`. Также вместо него отлично подойдёт `book-antiqua`.