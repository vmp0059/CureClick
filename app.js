const bcrypt = require("bcrypt");
require("dotenv").config();
const db=require("./config/db");

const express=require("express");
const session=require("express-session");
const path=require("path");



const app=express();

app.use(express.urlencoded({extended:true}));
app.use(express.static(path.join(__dirname, "public")));

app.use(
  session({
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false
  })
);

//View engine setup
app.set("view engine","ejs");
app.set("views",path.join(__dirname,"views"));

// Routes placeholder
app.get("/", (req, res) => {
  res.render("login");
});

// Register page
app.get("/register", (req, res) => {
  res.render("register");
});

// Handle registration
app.post("/register", async (req, res) => {
  const { name, email, password, age, gender, phone } = req.body;

  const hashedPassword = await bcrypt.hash(password, 10);

  const sql = `
    INSERT INTO patients (name, email, password, age, gender, phone)
    VALUES (?, ?, ?, ?, ?, ?)
  `;

  db.query(
    sql,
    [name, email, hashedPassword, age, gender, phone],
    (err, result) => {
      if (err) {
        console.error(err);
        return res.send("Registration failed");
      }
      res.redirect("/");
    }
  );
});

//;ogin with registerd email
app.post("/login", (req, res) => {
  const { email, password } = req.body;

  const sql = "SELECT * FROM patients WHERE email = ?";

  db.query(sql, [email], async (err, results) => {
    if (err) {
      console.error(err);
      return res.send("Database error");
    }

    if (results.length === 0) {
      return res.send("User not found");
    }

    const user = results[0];

    const match = await bcrypt.compare(password, user.password);
    if (!match) {
      return res.send("Incorrect password");
    }

    // Save user session
    req.session.userId = user.patient_id;
    req.session.userName = user.name;

    res.redirect("/dashboard");
  });
});

//Dashboard
app.get("/dashboard", (req, res) => {
  if (!req.session.userId) {
    return res.redirect("/");
  }
  res.render("dashboard", {
    userName: req.session.userName
  });
});


//Logout

app.get("/logout", (req, res) => {
  req.session.destroy();
  res.redirect("/");
});


//show booking page
app.get("/appointments/new", (req, res) => {
  if (!req.session.userId) return res.redirect("/");

  db.query("SELECT * FROM doctors", (err, doctors) => {
    if (err) return res.send("Error loading doctors");
    res.render("book-appointment", { doctors });
  });
});


//Handle appoinment booking
app.post("/appointments", (req, res) => {
  if (!req.session.userId) return res.redirect("/");

  const { doctor_id, appointment_date } = req.body;

  const sql = `
    INSERT INTO appointments (patient_id, doctor_id, appointment_date, status)
    VALUES (?, ?, ?, 'Pending')
  `;

  db.query(
    sql,
    [req.session.userId, doctor_id, appointment_date],
    (err) => {
      if (err) {
        console.error(err);
        return res.send("Failed to book appointment");
      }
      res.redirect("/appointments");
    }
  );
});


//View Patient Appointments
app.get("/appointments", (req, res) => {
  if (!req.session.userId) return res.redirect("/");

  const sql = `
    SELECT a.appointment_date, a.status,
           d.name AS doctor_name, d.specialization
    FROM appointments a
    JOIN doctors d ON a.doctor_id = d.doctor_id
    WHERE a.patient_id = ?
  `;

  db.query(sql, [req.session.userId], (err, appointments) => {
    if (err) return res.send("Error fetching appointments");
    res.render("appointments", { appointments });
  });
});

//Show Doctor Login
app.get("/doctor", (req, res) => {
  db.query("SELECT * FROM doctors", (err, doctors) => {
    if (err) return res.send("Error loading doctors");
    res.render("doctor-login", { doctors });
  });
});


//Doctor Dashboard(View Appointments)
app.get("/doctor/dashboard", (req, res) => {
  const doctorId = req.query.doctor_id;

  const sql = `
    SELECT a.appointment_id, a.appointment_date, a.status,
           p.name AS patient_name
    FROM appointments a
    JOIN patients p ON a.patient_id = p.patient_id
    WHERE a.doctor_id = ?
  `;

  db.query(sql, [doctorId], (err, appointments) => {
    if (err) return res.send("Error loading appointments");
    res.render("doctor-dashboard", { appointments, doctorId });
  });
});


//update status route
app.post("/doctor/update-status", (req, res) => {
  const { appointment_id, status, doctor_id } = req.body;

  const sql = "UPDATE appointments SET status = ? WHERE appointment_id = ?";

  db.query(sql, [status, appointment_id], err => {
    if (err) return res.send("Update failed");
    res.redirect(`/doctor/dashboard?doctor_id=${doctor_id}`);
  });
});


//admin routes
app.get("/admin", (req, res) => {
  db.query("SELECT * FROM doctors", (err, doctors) => {
    res.render("admin", { doctors });
  });
});

app.post("/admin/add-doctor", (req, res) => {
  const { name, specialization, email } = req.body;

  db.query(
    "INSERT INTO doctors (name, specialization, email, password) VALUES (?, ?, ?, 'dummy')",
    [name, specialization, email],
    () => res.redirect("/admin")
  );
});

app.get("/admin/delete/:id", (req, res) => {
  db.query(
    "DELETE FROM doctors WHERE doctor_id = ?",
    [req.params.id],
    () => res.redirect("/admin")
  );
});



app.listen(3000, () => {
  console.log("Server running on http://localhost:3000");
});