# Financial Action Planner

A full-stack financial decision-support application designed to help people understand their financial situation, protect essential needs, prioritize obligations, and build a practical plan for moving forward.

## Overview

Financial Action Planner is being developed to help people facing financial pressure make informed decisions about their next steps.

The planned application guides users through six stages: **Assess, Prioritize, Explain, Act, Track, and Reassess**. Users will be able to review their circumstances, understand rule-based recommendations and their limitations, choose a plan, manage Action Items, and revisit their decisions when circumstances change.

The project emphasizes clear explanations, realistic priorities, privacy, and user control. Recommendations will remain separate from plans that a user explicitly accepts.

**Development status:** The project is in preparation and development. The current snapshot contains planning records and an application-repository starter, but no runnable application. The features below describe the intended MVP and are not yet available for use.

## Features

Planned MVP features include:

- Guided Quick Assessment and a more detailed financial profile
- Identification of essential needs, urgent obligations, and financial uncertainties
- Financial prioritization that distinguishes confirmed, estimated, and unknown information
- Comparison of urgency-first, debt avalanche, debt snowball, and hybrid debt strategies
- Transparent, rule-based recommendations with explanations and limitations
- Explicit user acceptance of an Active Plan
- Action Items for managing next steps and tracking progress
- Reassessment as financial circumstances change, without automatically replacing an accepted plan
- Pseudonymous user accounts with authentication and server-side authorization
- An encrypted local vault for sensitive financial information, goals, and accepted plans
- Encrypted portable backup and restoration designed to work independently of the original server account

## Technologies

The planned technology stack is listed below. These technologies are not yet implemented in the supplied application snapshot.

<p>
  <a href="https://developer.mozilla.org/en-US/docs/Web/HTML" title="HTML">
    <img src="https://cdn.jsdelivr.net/gh/devicons/devicon/icons/html5/html5-original.svg" alt="HTML" width="40" height="40">
  </a>
  &nbsp;
  <a href="https://developer.mozilla.org/en-US/docs/Web/CSS" title="CSS">
    <img src="https://cdn.jsdelivr.net/gh/devicons/devicon/icons/css3/css3-original.svg" alt="CSS" width="40" height="40">
  </a>
  &nbsp;
  <a href="https://developer.mozilla.org/en-US/docs/Web/JavaScript" title="JavaScript">
    <img src="https://cdn.jsdelivr.net/gh/devicons/devicon/icons/javascript/javascript-original.svg" alt="JavaScript" width="40" height="40">
  </a>
  &nbsp;
  <a href="https://nodejs.org/" title="Node.js">
    <img src="https://cdn.jsdelivr.net/gh/devicons/devicon/icons/nodejs/nodejs-original.svg" alt="Node.js" width="40" height="40">
  </a>
  &nbsp;
  <a href="https://expressjs.com/" title="Express">
    <img src="https://cdn.jsdelivr.net/gh/devicons/devicon/icons/express/express-original.svg" alt="Express" width="40" height="40">
  </a>
  &nbsp;
  <a href="https://www.mongodb.com/" title="MongoDB">
    <img src="https://cdn.jsdelivr.net/gh/devicons/devicon/icons/mongodb/mongodb-original.svg" alt="MongoDB" width="40" height="40">
  </a>
</p>

- [EJS](https://ejs.co/)
- [IndexedDB](https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API) — planned local structured storage

## Run Locally

Local installation and startup instructions are not yet available. The current snapshot does not include application source code, a dependency manifest, or a runnable server.

This section will be updated when the application is implemented and its setup steps can be verified.

## Privacy and Data Recovery

The planned architecture separates data stored locally from data managed by the server. Sensitive financial profiles, goals, and accepted Active Plans are intended to be stored in an encrypted local vault. The server is intended to manage pseudonymous accounts, authentication, Action Items, and progress information.

The design also calls for a complete, encrypted, portable backup that users can restore without access to their original server account. These protections are design requirements, **not implemented or verified security features** in the current snapshot.

## Live Site

https://financial-action-planner.onrender.com/

## Screenshots

![Financial Action Planner desktop view](./assets/screenshots/fiancial-action-planner-desktop.png)

## Financial Information Notice

Financial Action Planner is intended to provide educational financial planning and decision support. It is not a substitute for qualified financial, legal, tax, investment, bankruptcy, or other professional advice. The application is not intended to guarantee any financial outcome.
