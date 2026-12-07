# Размещение метронома на сервере

Метроном — полностью статический сайт: `index.html`, `melody-data.js`, `staff-accidentals.js`.
Нет бэкенда, нет базы данных, звук синтезируется в браузере через Web Audio API.
Поэтому сервер на 1 ГБ памяти (и даже обычный виртуальный хостинг) для него избыточен —
достаточно раздачи статики.

## Куда можно положить

| Вариант | Цена | Что нужно | Плюсы и минусы |
|---|---|---|---|
| GitHub Pages (этот репозиторий) | 0 ₽ | уже включено | Бесплатно и без обслуживания; иногда медленно открывается из России |
| Объектное хранилище Selectel | от 1 ₽/мес за хранение ([Selectel](https://selectel.ru/blog/staticheskie-sajty-v-oblachnom-xranilishhe/)) | аккаунт Selectel + S3-ключи | Самый дешёвый настоящий российский хостинг, домен свой или их |
| VDS 1-1-10 в Selectel | 200 ₽/мес, 0,27–0,30 ₽/час ([Selectel VDS](https://vds.selectel.ru/ru/pricing.html)) | аккаунт Selectel, оплата | 1 vCPU, 1 ГБ RAM, 10 ГБ — для статики всё равно много; тариф часто распродан |
| Облачный сервер Standard Line | от 948,50 ₽/мес ([Selectel](https://selectel.ru/services/cloud/servers/)) | аккаунт Selectel, оплата | Нужен только если появится бэкенд (например, синхронизация настроек) |

Вывод: для «максимум один онлайн» правильный вариант — объектное хранилище Selectel
(единицы рублей в месяц) или бесплатный GitHub Pages, а не VPS за 200–950 ₽.

## Вариант 1. GitHub Pages

Уже включён для ветки `main`, корень репозитория.

Адрес: https://victorkrivenko4949-commits.github.io/metronom/

Обновление: запушить изменения в `main` — сайт пересоберётся автоматически за минуту.

## Вариант 2. Объектное хранилище Selectel (самый дешёвый российский вариант)

1. Зарегистрировать аккаунт на [selectel.ru](https://selectel.ru) и создать проект.
2. В панели: Объектное хранилище → создать бакет, например `metronom`, регион ru-1.
3. Управление доступом → сервисные пользователи → создать пользователя с доступом к бакету,
   выпустить S3-ключи (Access Key и Secret Key).
4. Локально выполнить:

```bash
export AWS_ACCESS_KEY_ID=...
export AWS_SECRET_ACCESS_KEY=...
./deploy/deploy-selectel-s3.sh metronom
```

5. В настройках бакета включить «Хостинг статических сайтов», индексный документ `index.html`.
6. Сайт будет доступен по адресу `https://metronom.s3.storage.selcloud.ru/index.html`.
   Свой домен подключается через CNAME на этот адрес.

Скрипт `deploy/deploy-selectel-s3.sh` заливает только файлы сайта (тесты и папку `deploy`
исключает), ставит `public-read`, кэш на сутки и `no-cache` для `index.html`.

## Вариант 3. VPS (если понадобится бэкенд)

```bash
# на сервере, после установки docker
git clone https://github.com/victorkrivenko4949-commits/metronom.git
cd metronom
docker build -f deploy/Dockerfile -t metronom .
docker run -d --restart unless-stopped -p 80:80 --name metronom metronom
```

HTTPS — через Caddy или certbot на хосте. Конфиг nginx внутри контейнера:
`deploy/nginx.conf` (gzip, кэш статики, SPA-фолбэк).

## Проверка после деплоя

- Открыть адрес на телефоне: метроном должен тикать после первого нажатия (звук в браузере
  включается только по действию пользователя).
- Проверить разделы «Тренировка», «Аккорды», тюнер.
- Убедиться, что `melody-data.js` и `staff-accidentals.js` отдаются с кодом 200.
