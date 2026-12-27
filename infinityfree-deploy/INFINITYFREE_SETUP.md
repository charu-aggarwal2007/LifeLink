# Deploy LifeLink on InfinityFree (PHP + MySQL)

This folder contains a **complete, ready-to-upload PHP 8 + MySQL build of LifeLink** engineered specifically for **InfinityFree** shared hosting — including every feature (auth, OTP verification, blood search, inventory alerts, 5-step request wizard, interactive map, donation certificates, ambulance dispatch, and Admin Console).

## Step 1: Create a MySQL Database in InfinityFree
1. Sign in to **InfinityFree** (`app.infinityfree.com`) and open your hosting account.
2. Go to **MySQL Databases** and create a new database named `lifelink`.
3. Note down the 4 values shown under **MySQL Details**:
   - **MySQL Hostname** (e.g., `sql211.infinityfree.com`)
   - **Database Name** (e.g., `if0_38XXXXXX_lifelink`)
   - **MySQL Username** (e.g., `if0_38XXXXXX`)
   - **MySQL Password** (your vPanel password)

## Step 2: Import the Database (`lifelink_mysql.sql`)
1. Inside InfinityFree's **MySQL Databases** page, click **phpMyAdmin** next to your new `lifelink` database.
2. Click the **Import** tab at the top.
3. Choose the file:
   `infinityfree-deploy/lifelink_mysql.sql`
4. Scroll down and click **Import** / **Go**.
   *(You should see 11 tables created and seeded with realistic demo data.)*

## Step 3: Edit `api/config.php`
1. Open `infinityfree-deploy/htdocs/api/config.php` in any text editor.
2. Replace `db_host`, `db_name`, `db_user`, and `db_pass` with the 4 values from Step 1.
3. Change `jwt_secret` to any random long string (20+ characters).
4. Save the file.

## Step 4: Upload to InfinityFree `htdocs/`
1. Open **File Manager** in InfinityFree (or connect via **FileZilla FTP**).
2. Open the **`htdocs/`** directory on the server (delete any default `index2.html` placeholder if present).
3. Upload **everything inside** `infinityfree-deploy/htdocs/` directly into the server's `htdocs/` folder:
   - `.htaccess` *(make sure hidden dotfiles are uploaded!)*
   - `index.html`
   - `assets/` folder
   - `api/` folder (`config.php` and `index.php`)
4. Visit your live InfinityFree domain (e.g., `https://yourname.infinityfreeapp.com`)!

## Demo Accounts
| Role | Email | Password |
| :--- | :--- | :--- |
| **Admin** | `admin@lifelink.org` | `Admin@123` |
| **Donor** | `donor@lifelink.org` | `Donor@123` |
| **Patient** | `patient@lifelink.org` | `Patient@123` |

## Troubleshooting
- **500 Error or DB Connection Failed:** Double-check `db_host`, `db_name`, `db_user`, and `db_pass` in `htdocs/api/config.php`, then visit `https://yourdomain.com/api/health` in your browser to test the API directly.
- **404 on `/api/...` routes:** Confirm the hidden `.htaccess` file was uploaded into `htdocs/`.
- **Note on InfinityFree browser check:** InfinityFree applies a free-tier browser cookie check on first visit; loading your site directly in a browser works normally.
