# PostgreSQL Setup, Migrations, and Backup Guidance

## 1. Create Database and Role
```sql
CREATE USER bug_admin WITH PASSWORD 'strong_password_here';
CREATE DATABASE bug_tracker_db OWNER bug_admin;
GRANT ALL PRIVILEGES ON DATABASE bug_tracker_db TO bug_admin;
```

Or using `psql`:
```bash
psql -U postgres -c "CREATE DATABASE bug_tracker_db;"
psql -U postgres -d bug_tracker_db -f database/schema.sql
```

## 2. Configure Environment Variables
Copy `backend/.env.example` to `backend/.env` and update `DATABASE_URL` and `JWT_SECRET_KEY`.

## 3. Run Alembic Migrations
```bash
cd backend
alembic upgrade head
```

## 4. Load Demonstration Seed Data (Optional)
```bash
psql -U postgres -d bug_tracker_db -f database/seed.sql
```
*(Or leave `AUTO_SEED=true` on first FastAPI startup to insert demonstration records automatically if `users` is empty.)*

## 5. Database Backup & Restore
### Logical Backup (Recommended Daily Cron / Task Scheduler)
```bash
pg_dump -U postgres -h localhost -F c -b -v -f bug_tracker_backup_$(date +%Y%m%d).dump bug_tracker_db
```
### Plain SQL Backup
```bash
pg_dump -U postgres -h localhost -f bug_tracker_backup.sql bug_tracker_db
```
### Restore from Custom Dump
```bash
pg_restore -U postgres -h localhost -d bug_tracker_db -c -v bug_tracker_backup_YYYYMMDD.dump
```
