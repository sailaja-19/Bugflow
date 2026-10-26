# Presentation Summary (61 Slides)

## Slide 1

Intelligent Software Defect Tracking System with Resolution Assistance

Introduction and kick-off

---

## Slide 2

Introduction

In modern software development, applications are continuously developed, tested, and improved. During this process, development teams may identify different types of issues such as software bugs, feature requests, enhancements, and technical problems. Managing a large number of issues using spreadsheets, emails, or separate communication tools can make it difficult to track their status, assign responsibilities, and monitor their resolution.

BugFlow

 – Software Issue Tracking & Resolution Platform

 is designed to provide a centralized system for managing software issues throughout their complete lifecycle. The platform allows users to report issues, provide details such as severity and priority, assign issues to responsible team members, monitor progress, and track the issue until it is resolved and closed.

BugFlow

 also supports collaboration between developers, testers, project managers, and other stakeholders. Users can communicate through comments, attachments, activity history, and issue updates. The platform can also support sprint planning and backlog management, allowing teams to organize issues into development cycles.

In addition, 

BugFlow

 provides analytics and reporting capabilities to help teams understand defect trends, issue resolution performance, backlog health, and software quality. REST APIs and integration capabilities can connect the platform with development tools, Git repositories, and CI/CD workflows.

Overall, 

BugFlow

 transforms software issue management from a fragmented process into a 

structured, centralized, and data-driven workflow

, helping development teams improve collaboration, track issues efficiently, and maintain better software quality.

---

## Slide 3



---

## Slide 4

🧩 Main idea of the project

The easiest way to remember 

BugFlow

 is:

Report → Prioritize → Assign → Fix → Test → Close → 

Analyze

---

## Slide 5

1. 🐞 Issue Reporting

Users can create different types of issues:

Bugs 

Feature requests 

Enhancements 

Support tickets 

Technical debt items 

The system captures all the necessary information about the issue. 

2. 🚦 Classification & Prioritization

Not every bug is equally important.

For example:

Bug A:

 Button 

color

 is slightly wrong.

Bug B:

 Users cannot log in.

Obviously, Bug B should be fixed first.

So 

BugFlow

 uses things like:

Severity 

Business impact 

Affected component 

Priority 

to help the team decide 

which issue should be handled first

.

---

## Slide 6

3. 👨‍💻 Assignment & Collaboration

Once an issue is created, it can be assigned to a developer.

Team members can then:

Comment 

Add attachments 

Add code references 

Reassign issues 

Escalate issues 

Track activities 

This allows developers, testers, and project managers to work together. 

---

## Slide 7

4. 🏃 Sprint & Release Management

BugFlow

 also connects issue tracking with 

Agile development

.

For example:

Project

   ↓

Backlog

   ↓

Sprint 1

   ↓

Sprint 2

   ↓

Sprint 3

   ↓

Release

Issues can be assigned to sprints, grouped with epics/stories/tasks, and monitored for release readiness.

---

## Slide 8

Sprint

 is a 

short, fixed period in which the development team works on a selected group of tasks/bugs

.

That 

2-week period is called a Sprint

.

🔄 Simple example

BACKLOG

100 Issues

    ↓

Select important issues

    ↓

┌──────────────────────┐

│      SPRINT 1        │

│      2 Weeks         │

│                      │

│ BUG001               │

│ BUG005               │

│ BUG008               │

│ BUG012               │

│ BUG015               │

└──────────────────────┘

    ↓

Develop → Test → Resolve

    ↓

Sprint Completed

---

## Slide 9

5. 🔐 User Management & Security

The platform needs different users and permissions.

For example:

Admin

 ├── Manage users

 └── Monitor projects

Project Manager

 ├── Assign issues

 └── Monitor progress

Developer

 ├── View assigned bugs

 └── Update/fix issues

Tester

 ├── Report bugs

 └── Verify fixes

The project specifies 

Spring Security and JWT authentication

 for role-based access control. 

---

## Slide 10

6. 🔌 REST APIs & Integration

BugFlow

 is not intended to work as an isolated application.

It provides REST APIs for things such as:

Creating issues 

Assigning issues 

Updating status 

Managing sprints 

Retrieving analytics 

It can also integrate with Git repositories and CI/CD pipelines. Docker and GitHub Actions are specified for packaging and deployment automation.

---

## Slide 11

7. 📊 Analytics Dashboard

Finally, management needs to know:

“How many bugs do we have?”

“Are bugs increasing or decreasing?”

“How quickly are developers resolving them?”

“Is the release ready?”

So 

BugFlow

 provides dashboards and quality analytics such as defect trends, resolution metrics, backlog analysis, and release quality indicators. 

---

## Slide 12

Milestone 1: Issue Tracking Foundation

---

## Slide 13

Day 1 – Project Setup & Database

Learn:

Introduction to 

BugFlow

Project structure 

Spring Boot setup 

PostgreSQL database 

Basic database tables: Users, Projects, Issues

---

## Slide 14

What is 

BugFlow

?

"

BugFlow

 is a software issue tracking system. When a tester finds a bug in an application, instead of sending an email or maintaining an Excel sheet, they can create an issue in 

BugFlow

. The development team can then assign, fix, test, and track that issue."

---

## Slide 15

Simple example

Suppose we have an 

Online Shopping Application

.

A tester finds:

"Payment button is not working."

They create an issue:

Issue ID      : BUG001

Title         : Payment button not working

Type          : Bug

Severity      : High

Priority      : High

Status        : Open

Assigned To   : Developer

BugFlow

 stores this information in the database.

---

## Slide 16

2. 🧩 Understand the Basic Modules

BugFlow

                │

       ┌────────┼────────┐

       ↓        ↓        ↓

     Users   Projects   Issues

                         │

                         ↓

                      Status

---

## Slide 17

Users

Stores information about people using the system.

Example:

User ID | Name   | Role

--------|--------|--------------

1       | Ravi   | Developer

2       | Priya  | Tester

3       | Arun   | Admin

---

## Slide 18

Projects

Stores software projects.

Example:

Project ID | Project Name

-----------|----------------------

1          | Online Shopping

2          | Hospital Management

Issues

Stores bugs and other software issues.

Example:

Issue ID | Title                  | Status

---------|------------------------|---------

BUG001   | Login not working      | Open

BUG002   | Payment failure        | In Progress

BUG003   | Wrong dashboard value  | Resolved

---

## Slide 19

Workflow Status

This tells us where the issue currently is.

Open

 ↓

In Progress

 ↓

Testing

 ↓

Resolved

 ↓

Closed

---

## Slide 20

3. 🗄️ What is a Database?

A database is like a digital storage room where our application keeps information safely and in an organized way.

For 

BugFlow

, we need to store:

Users 

Projects 

Issues 

Issue status 

Issue assignments 

Later, comments, sprints, history, etc. 

The project specifies 

PostgreSQL

 as the relational database and 

Spring Data JPA

 for database persistence. 

---

## Slide 21

4. 🐘 Why PostgreSQL?

"PostgreSQL is the database where 

BugFlow

 will store its application data."

For example:

BugFlow

 Application

        ↓

   Spring Boot

        ↓

   Spring Data JPA

        ↓

    PostgreSQL

        ↓

BugFlow

 Data

So when a user creates a bug, the application sends that information to PostgreSQL.

---

## Slide 22

5. 🏗️ Basic Database Design

For Day 1 start with four basic tables:

Users Table

users

----------------

id

name

email

password

role

Projects Table

projects

----------------

id

name

description

created_date

---

## Slide 23

Issues Table

issues

----------------

id

title

description

issue_type

severity

priority

status

project_id

assigned_to

created_date

Workflow States

workflow_states

----------------

id

state_name

---

## Slide 24

6. 🔗 How the Tables Connect

This is an important concept 

USER

 │

 │ creates / manages

 ↓

ISSUE

 │

 │ belongs to

 ↓

PROJECT

For example:

Ravi

 ↓

BUG001 – Login not working

 ↓

Online Shopping Project

---

## Slide 25

So we can find:

Which user created the issue?

Which project does the issue belong to?

Who is responsible for fixing it?

---

## Slide 26

7. 👨‍💻 Student Task for Day 1

Give students these tasks:

Task 1 – Project Setup

Create the basic Spring Boot project.

Task 2 – Database Setup

Install/configure PostgreSQL and create a 

BugFlow

 database.

Task 3 – Create Tables

Create:

users

projects

issues

workflow_states

Task 4 – Insert Sample Data

Students can insert:

User:

Ravi – Developer

Project:

Online Shopping Application

Issue:

BUG001 – Login button not working

Status:

Open

Task 5 – Verify

Students should verify that the data is successfully stored in PostgreSQL.

---

## Slide 27



---

## Slide 28

Day 2 – User Login & Role Management

Learn:

User registration/login 

Authentication 

Authorization 

User roles 

Roles:

Admin 

Project Manager 

Developer 

Tester 

The project requires role-based authentication and authorization.

---

## Slide 29

Will learn how users securely 

register, log in, and access 

BugFlow

 according to their role

. Milestone 1 requires role-based authentication and authorization.

---

## Slide 30

Authentication

 means:

“Who are you?”

Example: User enters email + password → system verifies the user.

Authorization

 means:

“What are you allowed to do?”

---

## Slide 31

Role

Access

Admin

Manage users, projects and overall system

Project Manager

Manage issues, assignments and projects

Developer

View and update assigned issues

Tester

Create and test/verify issues

---

## Slide 32

Register

   ↓

Login

   ↓

Validate Email & Password

   ↓

Identify User Role

   ↓

Generate Authentication Token

   ↓

Open Role-Based Dashboard

---

## Slide 33

3. Main Topics

User registration 

Login page 

Password handling 

User roles 

Authentication 

Authorization 

JWT authentication 

Protected APIs 

Role-based dashboard access 

The project specifies 

Spring Security and JWT authentication

 for role-based access control. 

---

## Slide 34

4. Student Tasks

Task 1:

 Create the User model/table.

Task 2:

 Create registration functionality.

Task 3:

 Create the login API and UI.

Task 4:

 Implement authentication.

Task 5:

 Add the four roles:

ADMIN

PROJECT_MANAGER

DEVELOPER

TESTER

Task 6:

 Test role-based access.

For example:

Developer Login

       ↓

Developer Dashboard

       ↓

My Assigned Issues

       ↓

Update Issue Status

But a developer should 

not

 be able to access Admin-only functions.

---

## Slide 35



---

## Slide 36

Day 3 – Issue Management

Learn:

What is an issue? 

Bug creation 

Issue status 

Severity and priority 

Issue assignment

---

## Slide 37

To build the 

core Issue Management module

 of 

BugFlow

. The aim is to allow users to 

create, view, update, delete, assign, and track software issues

.

This directly supports Milestone 1's requirement for 

issue creation, editing, assignment, and tracking

. 

---

## Slide 38

What is an Issue?

Bug 

Feature request 

Enhancement 

Support ticket 

Issue Information

Issue ID 

Title 

Description 

Issue type 

Severity 

Priority 

Status 

Assigned developer 

Project

---

## Slide 39

Issue Status

Open

  ↓

In Progress

  ↓

Testing

  ↓

Resolved

  ↓

Closed

---

## Slide 40



---

## Slide 41

👨‍💻 Student Tasks

Task 1:

 Create the Issue model and database table.

Task 2:

 Create an 

Add Issue

 form.

Task 3:

 Display all issues in an 

Issue List

.

Task 4:

 Add 

Edit

 and 

Delete

 functionality.

Task 5:

 Add issue assignment to a developer.

Task 6:

 Allow users to update the issue status.

Task 7:

 Test the Issue APIs using Postman.

---

## Slide 42



---

## Slide 43

Day 4 – Dashboard & UI

Learn:

Dashboard design 

Issue summary 

Navigation 

Basic reports 

Dashboard can show:

Total Issues       25

Open Issues        12

In Progress         8

Resolved            5

---

## Slide 44

create a 

simple user interface and dashboard

 for 

BugFlow

.

The goal is to make it easy for users to 

view issues, monitor their status, and navigate through the application

. This supports the Milestone 1 requirement for an initial issue-tracking report and workflow dashboard

---

## Slide 45

1. Dashboard

Explain that a dashboard gives a quick summary of the project.

For example:

Total Issues       25

Open Issues        12

In Progress         8

Resolved            5

2. Issue List

Students should display:

Issue ID 

Title 

Type 

Priority 

Severity 

Status 

Assigned developer 

Actions

---

## Slide 46

3. Navigation

Basic menu:

Dashboard

Projects

Issues

Users

Reports

Logout

---

## Slide 47

4. Role-Based UI

The interface should change according to the user's role.

For example:

Admin:

 Users, Projects, Issues, Reports 

Project Manager:

 Projects, Issues, Sprints, Reports 

Developer:

 My Issues, Projects, Comments 

Tester:

 Report Issues, My Tests, Issues

---

## Slide 48

👨‍💻 Student Tasks

Create the 

BugFlow

 dashboard. 

Add navigation/sidebar. 

Display issue summary cards. 

Create an issue list/table. 

Add search/filter options. 

Connect the UI with the existing issue data. 

Show appropriate menus based on user role. 

Test dashboard navigation.

---

## Slide 49



---

## Slide 50

Day 5 – Testing & Milestone Demo

Learn:

Basic application testing 

Login testing 

Issue CRUD testing 

Role testing 

Bug fixing

---

## Slide 51

Milestone 1 focuses on the issue-tracking foundation, including authentication/authorization, issue creation, editing, assignment, tracking, database functionality, and the initial dashboard/reporting.

---

## Slide 52

1. Login Testing

Test Admin login 

Test Project Manager login 

Test Developer login 

Test Tester login 

Check incorrect password handling 

2. Issue Management Testing

Create an issue 

View an issue 

Edit an issue 

Assign an issue 

Change issue status 

Delete an issue

---

## Slide 53

3. Role-Based Access Testing

Check that users can only access their permitted functions.

Example:

Admin

   ↓

Users + Projects + Issues + Reports

Developer

   ↓

Assigned Issues + Status Update

Tester

   ↓

Report Issues + Testing

---

## Slide 54

4. Dashboard Testing

Check issue counts 

Check status information 

Check issue list 

Check search/filter functionality 

5. Bug Fixing

Students should identify and fix problems such as:

Login failure 

Database errors 

Incorrect issue status 

Assignment errors 

UI/navigation problems

---

## Slide 55

👨‍💻 Student Tasks

Test the complete login process. 

Test all four user roles. 

Test Issue CRUD operations. 

Test issue assignment and status changes. 

Test dashboard information. 

Fix identified errors. 

Verify PostgreSQL data. 

Take screenshots of completed modules. 

Prepare a short Milestone 1 documentation. 

Demonstrate the complete 

BugFlow

 workflow.

---

## Slide 56

Login

  ↓

Dashboard

  ↓

Create Issue

  ↓

Assign Developer

  ↓

Update Status

  ↓

Test / Verify

  ↓

Resolve Issue

  ↓

Dashboard Updated

---

## Slide 57



---

## Slide 58

BugFlow

 – Milestone 1 Deliverables

Milestone 1: Issue Tracking Foundation | Duration: 5 Days

By the end of Milestone 1, students should develop a basic working version of the 

BugFlow

 – Software Issue Tracking & Resolution Platform.

1. Functional Deliverables

1. Project Setup

Create the Spring Boot project.

Configure PostgreSQL database connectivity.

Establish the basic application structure.

2. User Authentication & Authorization

Implement a login page.

Support role-based access for Admin, Project Manager, Developer, and Tester.

Validate user credentials and restrict unauthorized access.

---

## Slide 59

3. Issue Management

Create new issues.

View the list of issues.

Edit and delete issues.

Assign issues to developers.

Update and track issue status.

4. Dashboard & UI

Develop the 

BugFlow

 dashboard.

Display total, open, in-progress, and resolved issues.

Create navigation menus and issue tables.

Implement basic search and filtering.

5. Database Management

Create tables for users, projects, and issues.

Store issue details, assignments, priorities, and statuses.

Verify database operations.

6. Testing

Test login functionality.

Test issue creation, editing, assignment, and status updates.

Verify role-based permissions.

Identify and fix errors.

---

## Slide 60



---

## Slide 61



---

