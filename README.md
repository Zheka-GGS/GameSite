# Game Catalog

Flask-приложение для каталога игр поддерживает локальный запуск и развёртывание
на GitHub Pages.

## Локальный запуск

```bash
pip install -r requirements.txt
python app.py
```

Сайт будет доступен по адресу `http://127.0.0.1:5000`.

## GitHub Pages

Изменения в ветке `main` или `master` запускают workflow
`.github/workflows/deploy-pages.yml`.

Workflow создаёт ветку `gh-pages` и публикует в ней собранный каталог `dist`.
После первого успешного запуска выберите источник страниц:

`Settings -> Pages -> Build and deployment -> Source -> Deploy from a branch`,
затем ветка `gh-pages`, папка `/ (root)`.
