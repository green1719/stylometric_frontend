# ЛР6. Адаптивность, PWA, Pages и HTTPS

## Запуск и публикация

**GitHub Pages (только mock).** В репозитории `stylometric_frontend` предусмотрен workflow `.github/workflows/pages.yml`: при публикации изменений ветки `lab6` (или `main`) он выполняет `npm ci`, `npm run lint`, `npm run build:pages` и загружает `dist` в Pages. В GitHub → Settings → Pages выберите **Build and deployment → Source: GitHub Actions**. После успешного выполнения workflow откройте `https://green1719.github.io/stylometric_frontend/`. При другом имени репозитория путь устанавливается workflow автоматически. Сборка Pages всегда возвращает `TEXT_SAMPLES_MOCK`, не выполняет API-запросы, не предлагает вход и добавление. Рабочий вход доступен по локальному HTTPS.

Для публикации из этого каталога (ветка `lab6`), сохранив прежние непроиндексированные скриншоты вне коммита:

```sh
git add .github/workflows/pages.yml .gitignore README.md LAB6_DEPLOYMENT.md docs/deployment.drawio eslint.config.js index.html package.json public server src/App.tsx src/components/AppNavbar.tsx src/features/samples/samplesThunks.ts src/main.tsx src/pages/AddSamplePage.tsx src/styles.css src/vite-env.d.ts vite.config.ts
git commit -m "feat: responsive PWA, Pages and local HTTPS"
git push origin lab6
```

Для локальной проверки Pages-сборки в этом каталоге: `npm run build:pages`, затем `npm run preview -- --host 127.0.0.1` (для проверки пути `/stylometric_frontend/` используйте Pages после публикации).

**Локальная сеть и бэкенд.** Запустите контейнеры в соседнем каталоге `stylometry_project`: `docker compose -f stylometry_docker-compose.yml up -d --build`. На Mac получите адрес Wi-Fi: `ipconfig getifaddr en0` (для другого интерфейса уточните его через `networksetup -listallhardwareports`). В терминале этого фронтенд-репозитория:

```sh
npm ci
sh server/make-certs.sh 192.168.1.42  # замените на реальный IP ноутбука
npm run build
npm run serve:https
```

Откройте на ноутбуке `https://localhost:3443/grid`, на телефоне в той же Wi-Fi сети — `https://192.168.1.42:3443/grid`. Сертификат включает этот IP в SAN; если IP сменился, повторите генерацию сертификата с новым адресом. Разрешите входящие подключения Node.js в брандмауэре Mac. На телефон перенесите **только** `certs/ca.crt` и установите его как доверенный корневой сертификат (на iPhone: установка профиля, затем Настройки → Основные → Об этом устройстве → Доверие сертификатам; на Android: настройки безопасности → установка сертификата CA). Сертификаты предназначены лишь для этой локальной лабораторной сети. Файлы `certs/*.key` остаются на ноутбуке, каталог `certs/` исключён из Git.

Проверка с ноутбука: `curl --cacert certs/ca.crt https://192.168.1.42:3443/api/samples`. Страница, API и медиа идут через один HTTPS origin: Node отдаёт `dist`, проксирует `/api/*` в Go на `127.0.0.1:8080`, `/s3/*` в MinIO на `127.0.0.1:9000`. PostgreSQL и Redis обслуживают Go в Docker. Если браузер показывает ошибку сертификата, проверьте точный IP в адресной строке и доверие `ca.crt` на конкретном телефоне.

PWA устанавливается из Safari через «Поделиться → На экран Домой», из Chrome через «Установить приложение». При первом запуске онлайн service worker сохраняет HTML, JS, CSS и иконки; запрошенные иллюстрации и видео кешируются при просмотре. Офлайн гостю доступен mock, сетевые запросы к API не кешируются.

## Адаптивные значения для показа

| Ширина окна | Колонки плитки | Карточка | Промежуток |
| --- | ---: | --- | ---: |
| до 640 px | 2 | `aspect-ratio: 4 / 5`, ширина по контейнеру | 14 px |
| более 640 px | 2 | те же карточки внутри узкого блока 640 px | 14 px |

Максимальная ширина приложения — 640 px, как в версии ЛР-5: на широком экране сохраняется вертикальный макет под телефон. Значения в `src/styles.css`: `--stylometry-shell-width`, `.star-grid` и `.star-card`. Фильтр хранится в Redux `features/filters/filtersSlice.ts`: переход по карточке и обратно не сбрасывает его.

## Deployment diagram

Редактируемая UML-схема для отчёта: [`docs/deployment.drawio`](docs/deployment.drawio).

```mermaid
flowchart TB
  Phone["iPhone 15: браузер / PWA<br/>192.168.1.143 (пример)<br/>React · Redux · Axios · Service Worker"]
  Desktop["MacBook Air: браузер<br/>192.168.1.142<br/>React · Redux · Axios"]
  Pages["GitHub Pages: green1719.github.io<br/>185.199.108.153 (одна из A-записей)<br/>статика и mock"]
  subgraph Laptop["MacBook Air: 192.168.1.142"]
    Proxy["Node.js HTTPS reverse proxy :3443<br/>статика dist · /api · /s3"]
    Go["Go web service :8080<br/>REST API · JWT · бизнес-логика"]
    DB[("PostgreSQL :5432<br/>образцы и пользователи")]
    Redis[("Redis :6379<br/>JWT blacklist")]
    Minio[("MinIO :9000<br/>изображения и видео")]
  end
  Phone -->|"HTTPS GET статика / PWA"| Pages
  Phone -->|"HTTPS Wi-Fi :3443 · REST /api · медиа /s3"| Proxy
  Desktop -->|"HTTPS :3443 · REST /api"| Proxy
  Proxy -->|"HTTP /api/*"| Go
  Proxy -->|"HTTP /s3/*"| Minio
  Go -->|"TCP SQL"| DB
  Go -->|"TCP Redis"| Redis
  Go -->|"HTTP S3 API"| Minio
```

## Порядок 17 скриншотов

1–2. Телефон: URL Pages с mock; установка значка на главный экран. 3–6. Открыть PWA, изменить длину и тему/поиск, открыть карточку и вернуться: значение фильтра сохранено. 7. DevTools → размеры 390, 820, 1150 px: приложение остаётся вертикальным блоком шириной не более 640 px с двумя колонками. 8–12. Телефон: локальный `https://IP:3443`, вход, плитка, лента, детали и страница добавления; в Network у запроса `/api/samples` тот же HTTPS origin. 13–14. На ноутбуке показать SAN/IP сертификата (`openssl x509 -in certs/server.crt -text -noout`) и защищённое соединение в адресной строке телефона. 15–17. Код `styles.css` с максимальной шириной и пропорциями карточек; `filtersSlice.ts` с сохранением фильтра при переходе.

Реальные скриншоты телефона и опубликованный адрес появляются только после публикации workflow, запуска контейнеров и доверия сертификату на вашем устройстве.

## Контрольные вопросы

- **Flux:** однонаправленный поток данных: событие пользователя → действие → изменение состояния → новое представление.
- **Redux:** `store` хранит общее состояние; `dispatch(action)` отправляет действие; `reducer(state, action)` вычисляет новое состояние; компоненты читают store через селекторы. В проекте: `app/store.ts`, `features/filters/filtersSlice.ts`, `components/SampleFilter.tsx`.
- **Типы мобильных приложений:** нативные (Swift/Kotlin, прямой доступ к платформе); PWA (веб-приложение с manifest и service worker, устанавливается из браузера); гибридные оболочки (Capacitor); Tauri (системный WebView и нативный бэкенд, преимущественно настольные платформы, также мобильные сборки).
- **GitHub Pages:** размещает статические HTML/CSS/JS по HTTPS; серверный Go-код, базу и API там запустить нельзя. Поэтому Pages-вариант использует mock, локальная HTTPS-сборка использует API ноутбука.
