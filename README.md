# ชี้ไปที่ DB เดียวกับฝั่งแอดมิน


# ใช้คีย์เดียวกับฝั่งแอดมินในการ sign/verify JWT


# ตั้ง TTL เซสชันฝั่งแผนก (นาที)
DEPT_SESSION_TTL_MIN=480

# สำหรับ whitelist origin (ถ้าจะใช้ CORS เพิ่ม)
ADMIN_BASE_URL=http://localhost:3000

# ชื่อแผนก (จะฝังใน session)
DEPT_CODE=PHARM
DEPT_NAME=Pharmacy



# PGUSER=postgres
# PGHOST=localhost
# PGDATABASE=Admin_Project
# PGPASSWORD=admin
# PGPORT=5432

JWT_SECRET=65

BACKUP_DIR=./Data_backup
BACKUP_RETENTION_DAYS=7
PG_DUMP=pg_dump

# AGADMIN_BASE_URL=https://agadmin.your-domain.com
# AGADMIN_TOKEN=xxxxxxxxxxxxxxxxxxxxxxxx

# ได้มาจากหน้า Project ของ Neon (ควรจะมี sslmode=require มาให้แล้ว)
DATABASE_URL=postgresql://neondb_owner:npg_t3qyEwMk0hlQ@ep-winter-base-a11hmhs5-pooler.ap-southeast-1.aws.neon.tech/Admin_Project_neon?sslmode=require&channel_binding=require
PGSCHEMA=Admin
# ปล่อยว่างไว้ได้ ถ้า connection string มี sslmode=require อยู่แล้ว
# PGSSLMODE=require



# ใช้คีย์ชุดเดียวกันสำหรับลงลายเซ็น JWT
SSO_JWT_SECRET=super-long-random-string
# อายุ token (ฝั่งแอดมินตอนออกตั๋ว)
SSO_TOKEN_TTL_SECONDS=90


# ต้นทาง/ปลายทาง (กัน open redirect)
ADMIN_BASE_URL=https://localhost:3000
DEPT_OPD_BASE_URL=https://opd.example.com
# อนุญาต origin สำหรับ CORS
ALLOWED_ORIGINS=https://admin.example.com,https://opd.example.com

