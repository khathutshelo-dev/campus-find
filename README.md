# CampusFind

CampusFind is a full-stack Lost and Found web application designed for universities to help students and staff report, search for, and recover lost belongings. The platform provides a secure and organized way to connect people who have lost items with those who have found them.

<h2>Live Demo</h2>

<a href="https://campus-find-o06s.onrender.com" target="_blank">
    View Live Demo
</a>

## Features

* User registration and secure login
* JWT-based authentication
* Report lost items
* Report found items
* Upload multiple item images
* Search items by keywords
* Filter items by category, location, status, and date
* Item categories (Phones, Laptops, Bags, Keys, Student Cards, Wallets, Books, Clothing, and more)
* Detailed item pages
* User profiles
* My Reports dashboard
* Mark items as returned or recovered
* Secure messaging between users
* Real-time notifications
* Automatic matching of similar lost and found items
* Admin dashboard
* User management
* Report management
* Responsive design for desktop, tablet, and mobile devices

## Technologies

### Frontend

* HTML5
* CSS3
* JavaScript

### Backend

* Node.js
* Express.js

### Database

* PostgreSQL (Neon)

### Authentication

* JSON Web Tokens (JWT)
* bcrypt

### Additional Tools

* Multer (File Uploads)
* Git
* GitHub
* Render (Deployment)


## Installation

Clone the repository:

```bash
git clone https://github.com/khathutshelo-dev/campus-find.git
```

Navigate to the project directory:

```bash
cd campus-find
```

Install dependencies:

```bash
npm install
```

Create a `.env` file and add your environment variables:

```env
PORT=5000
DATABASE_URL=your_neon_database_url
JWT_SECRET=your_secret_key
```

Start the development server:

```bash
npm run dev
```

Or start the application normally:

```bash
npm start
```

The application will be available at:

```text
http://localhost:5000
```

## Roadmap

* User authentication
* Lost item reporting
* Found item reporting
* File uploads
* Search and filtering
* Secure messaging
* Smart item matching
* Notifications
* Admin dashboard
* Analytics dashboard
* Deployment on Render

## Future Improvements

* Email verification
* Password reset
* QR code verification for item collection
* Campus map integration
* AI-powered item matching
* Mobile application
* Multi-university support

## Author

Khathutshelo Dev

GitHub: https://github.com/khathutshelo-dev
