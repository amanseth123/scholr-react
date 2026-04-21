# Scholr Portal

Responsive React frontend for the student management backend in the neighboring `school-management-v2` project.

## What this app includes

- JWT login connected to `POST /api/auth/login`
- Admin-assisted signup connected to the admin creation APIs for teachers, students, and parents
- Full admin workspace for:
  - school profile
  - teachers
  - students
  - parents
  - exams
  - parent/student assignment
  - teacher/student assignment
- Teacher workspace for:
  - profile and assigned students
  - student attendance
  - self attendance
  - marks entry
- Student workspace for:
  - profile
  - dashboard
  - attendance
  - exams
  - marks
- Parent workspace for:
  - profile
  - child details
  - notifications
  - mark notification as read

## Important backend note

Your backend currently exposes public login, but not a public self-signup endpoint. Because of that, the `Signup` tab in this frontend is implemented as **admin-assisted onboarding**:

1. Enter admin credentials.
2. Choose whether you want to create a teacher, student, or parent account.
3. Submit the form.
4. The app calls the matching admin API and then pre-fills the new user's login credentials.

## How to run it

### 1. Start the backend

From the backend folder:

```bash
cd /Users/amanseth/Desktop/SchoolManagement/school-management-v2
mvn spring-boot:run
```

The backend is configured with `/api` as its context path and uses port `8080` by default.

### 2. Start the frontend

From this folder:

```bash
cd /Users/amanseth/Desktop/SchoolManagement/react-scholr
npm install
npm run dev
```

Open the app in your browser at:

```text
http://localhost:5173
```

## Demo credentials

- Admin: `admin` / `admin123`
- Teacher: `teacher1` / `teacher123`
- Student: `student1` / `student123`
- Parent: `parent1` / `parent123`

## Stepwise usage

### Admin flow

1. Log in with the admin account.
2. Open `School` to edit the school name or code.
3. Open `Teachers`, `Students`, or `Parents` to create or update accounts.
4. Open `Exams` to create the exam schedule.
5. Open `Assignments` to attach parents and teachers to students.

### Teacher flow

1. Log in as a teacher.
2. Open `Students` to view assigned students.
3. Open `Attendance` to mark student attendance or your own attendance.
4. Open `Marks` to submit marks.

Note: the backend does not currently provide a teacher exam listing endpoint, so the teacher marks form expects an `Exam ID`.

### Student flow

1. Log in as a student.
2. Open `Overview` for a quick dashboard snapshot.
3. Open `Profile`, `Attendance`, `Exams`, and `Marks` to inspect each data set separately.

### Parent flow

1. Log in as a parent.
2. Open `Children` to view each child’s teachers, attendance, exams, and marks.
3. Open `Notifications` to review alerts and mark them as read.

## Environment variables

Copy `.env.example` to `.env` if you want to change the backend target:

- `VITE_PROXY_TARGET`: backend origin used by the Vite dev proxy
- `VITE_API_BASE_URL`: API base path used by the frontend

## Build

```bash
npm run build
```
