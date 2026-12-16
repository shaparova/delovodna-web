# Деловодна Web Система - Направление за Развит

## Текущ Статус

Веб приложението на деловодната система е готово за развит! 🎉

### ✅ Завършено
- Web приложение с българския UI (Vite + Supabase)
- Суpabase база данни, таблици и RLS политики
- Регистрираш форма с автоматично создаване на профил
- Production build (npm run build) - успешен
- Dist папка готова за развит

### 📋 Следващи Стъпки

#### 1. **Верифицирайте веб приложението локално**
   ```bash
   cd delovodna-web
   npm run dev
   # Отидете на http://127.0.0.1:5173/
   # Опитайте да се регистрирате с email (например: test@example.com)
   # Влезте със същите учетни данни
   ```

#### 2. **Deploy към Netlify**

   **Опция А: Използване на GitHub (препоръчано)**
   1. Инициализирайте git репо:
      ```bash
      git init
      git add .
      git commit -m "Initial commit: Delovodna web app"
      git branch -M main
      ```
   2. Pushнете към GitHub
   3. Отворете https://netlify.com
   4. Кликнете "New site from Git"
   5. Свържете вашия GitHub репо
   6. Настройка:
      - Build command: `npm run build`
      - Publish directory: `dist`
   7. Add environment variables:
      - `VITE_SUPABASE_URL` = `https://nvwwdksdvocnxgckedid.supabase.co`
      - `VITE_SUPABASE_ANON_KEY` = `sb_publishable_YF2KhapZFXn7B8nyxU0V5A_d84X_sfR`
   8. Deploy!

   **Опция Б: Директно deploy на dist папката**
   1. Отворете https://netlify.com
   2. Drag & drop `dist` папката в браузъра
   3. Вашият сайт ще е жив веднага!

#### 3. **Конфигурирайте Supabase за Production**
   - Включете email verification (optional)
   - Настройте Row Level Security политиките според нуждите
   - Добавете във firewall/CORS настройките на вашия Netlify домейн

#### 4. **Загрузване на Съществуващите Документи**
   Използвайте миграционния скрипт:
   ```bash
   export SUPABASE_URL="https://nvwwdksdvocnxgckedid.supabase.co"
   export SUPABASE_SERVICE_ROLE_KEY="<получете от Supabase Settings>"
   export DMS_SQLITE_PATH="<път до стария SQLite database>"
   
   node supabase/migrate.mjs
   ```

## Информация за Конфигурация

### Supabase Проект
- **Project ID**: nvwwdksdvocnxgckedid
- **URL**: https://nvwwdksdvocnxgckedid.supabase.co
- **Анон Key**: sb_publishable_YF2KhapZFXn7B8nyxU0V5A_d84X_sfR
- **Таблици**: dms_profiles, dms_state, dms_attachments
- **Функции**: dms_get_state, dms_save_state, dms_active_role и други

### Нови Потребители
1. Всеки потребител може да се регистрира през регистрираш форма
2. Профилът се създава автоматично при регистрация
3. Default роля е "служител" (може да се промени в dms_profiles)
4. Admin профили имат роля "администратор"

### Улучшения
- Добавена регистрираш форма за удобство
- Автоматично създаване на профил
- Компилация към production оптимиран пакет
- Vite за бързо development

## Команди

```bash
# Development
npm run dev

# Production build
npm run build

# Преглед на production build локално
npm run preview

# Lint/format (ако е конфигурирано)
npm run lint
```

## Поддръжка

За всички въпроси или проблеми свързани с deployment-а:
1. Проверете Netlify deploy logs
2. Проверете browser console за грешки
3. Проверете Supabase logs за database грешки

Успешен deployment! 🚀
