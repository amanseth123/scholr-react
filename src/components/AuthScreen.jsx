import { useState } from 'react';
import { demoCredentials } from '../data/demoCredentials';
import { onboardingApi } from '../lib/api';
import { formatEnum } from '../lib/format';
import { CheckboxField, FormField, SelectField } from './FormField';

const defaultLoginForm = {
  username: '',
  password: '',
};

const defaultSignupForm = {
  adminUsername: '',
  adminPassword: '',
  role: 'TEACHER',
  name: '',
  email: '',
  phoneNumber: '',
  subjects: '',
  maxClassLevel: '',
  admissionDate: '',
  classId: '',
  category: '',
  gender: '',
  rteBeneficiary: false,
  username: '',
  password: '',
};

export default function AuthScreen({ onLogin }) {
  const [activeTab, setActiveTab] = useState('login');
  const [loginForm, setLoginForm] = useState(defaultLoginForm);
  const [signupForm, setSignupForm] = useState(defaultSignupForm);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  function updateForm(setter) {
    return (event) => {
      const { name, value, type, checked } = event.target;
      setter((current) => ({
        ...current,
        [name]: type === 'checkbox' ? checked : value,
      }));
    };
  }

  function applyDemoCredentials(credential) {
    setActiveTab('login');
    setError('');
    setSuccess('');
    setLoginForm({
      username: credential.username,
      password: credential.password,
    });
  }

  function applyAdminDemo() {
    setActiveTab('signup');
    setError('');
    setSuccess('');
    setSignupForm((current) => ({
      ...current,
      adminUsername: 'admin',
      adminPassword: 'admin123',
    }));
  }

  async function handleLogin(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    setSuccess('');

    try {
      await onLogin(loginForm);
    } catch (loginError) {
      setError(loginError.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleManagedSignup(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    setSuccess('');

    try {
      const result = await onboardingApi.createManagedAccount(signupForm);

      setSuccess(
        `${formatEnum(signupForm.role)} account created successfully. The login form is now pre-filled for the new user.`,
      );
      setActiveTab('login');
      setLoginForm(result.credentials);
      setSignupForm((current) => ({
        ...defaultSignupForm,
        adminUsername: current.adminUsername,
        adminPassword: current.adminPassword,
      }));
    } catch (signupError) {
      setError(signupError.message);
    } finally {
      setBusy(false);
    }
  }

  const roleOptions = [
    { value: 'TEACHER', label: 'Teacher' },
    { value: 'STUDENT', label: 'Student' },
    { value: 'PARENT', label: 'Parent' },
  ];

  return (
    <div className="auth-layout">
      <section className="auth-layout__hero">
        <div className="auth-hero__copy">
          <p className="eyebrow">Responsive React Frontend</p>
          <h1>One school portal for every role in your system.</h1>
          <p className="auth-hero__lede">
            Admins can manage the school setup, teachers can record attendance and marks, students can
            monitor performance, and parents can stay updated without friction.
          </p>
        </div>

        <div className="feature-grid">
          <article className="feature-card">
            <h2>Admin control</h2>
            <p>Manage school profile, teachers, students, parents, exams, and relationship mapping.</p>
          </article>
          <article className="feature-card">
            <h2>Teacher workflow</h2>
            <p>Take attendance, mark self presence, and record marks from a focused classroom workspace.</p>
          </article>
          <article className="feature-card">
            <h2>Student clarity</h2>
            <p>Show attendance, exams, marks, and teacher relationships in a simple, understandable view.</p>
          </article>
          <article className="feature-card">
            <h2>Parent visibility</h2>
            <p>Track children, notifications, and progress updates from a communication-first dashboard.</p>
          </article>
        </div>

        <div className="demo-credentials">
          <div className="demo-credentials__header">
            <div>
              <p className="eyebrow">Seeded Demo Accounts</p>
              <h2>Jump into any role quickly</h2>
            </div>
            <button type="button" className="button button--ghost" onClick={applyAdminDemo}>
              Use Admin For Signup
            </button>
          </div>

          <div className="demo-credentials__grid">
            {demoCredentials.map((credential) => (
              <button
                type="button"
                className="demo-card"
                key={credential.role}
                onClick={() => applyDemoCredentials(credential)}
              >
                <div className="demo-card__top">
                  <span className="demo-card__role">{credential.label}</span>
                  <span className="demo-card__pill">{credential.username}</span>
                </div>
                <p>{credential.helper}</p>
                <span className="demo-card__cta">Fill login</span>
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="auth-layout__panel">
        <div className="auth-panel">
          <div className="tab-switcher">
            <button
              type="button"
              className={activeTab === 'login' ? 'tab-switcher__button is-active' : 'tab-switcher__button'}
              onClick={() => {
                setActiveTab('login');
                setError('');
                setSuccess('');
              }}
            >
              Login
            </button>
            <button
              type="button"
              className={activeTab === 'signup' ? 'tab-switcher__button is-active' : 'tab-switcher__button'}
              onClick={() => {
                setActiveTab('signup');
                setError('');
                setSuccess('');
              }}
            >
              Signup
            </button>
          </div>

          <div className="auth-panel__intro">
            <h2>{activeTab === 'login' ? 'Welcome back' : 'Admin-assisted account creation'}</h2>
            <p>
              {activeTab === 'login'
                ? 'Use your school account to enter the workspace created for your role.'
                : 'The current backend exposes login publicly, while new accounts are provisioned through admin APIs with the extra teacher and student metadata the system now requires.'}
            </p>
          </div>

          {error ? <div className="message-strip message-strip--error">{error}</div> : null}
          {success ? <div className="message-strip message-strip--success">{success}</div> : null}

          {activeTab === 'login' ? (
            <form className="form-stack" onSubmit={handleLogin}>
              <FormField
                label="Username"
                name="username"
                value={loginForm.username}
                onChange={updateForm(setLoginForm)}
                placeholder="Enter your username"
                required
              />
              <FormField
                label="Password"
                name="password"
                type="password"
                value={loginForm.password}
                onChange={updateForm(setLoginForm)}
                placeholder="Enter your password"
                required
              />
              <button type="submit" className="button button--primary button--full" disabled={busy}>
                {busy ? 'Signing in...' : 'Login to portal'}
              </button>
            </form>
          ) : (
            <form className="form-stack" onSubmit={handleManagedSignup}>
              <div className="form-grid">
                <FormField
                  label="Admin username"
                  name="adminUsername"
                  value={signupForm.adminUsername}
                  onChange={updateForm(setSignupForm)}
                  placeholder="Admin credential required"
                  required
                />
                <FormField
                  label="Admin password"
                  name="adminPassword"
                  type="password"
                  value={signupForm.adminPassword}
                  onChange={updateForm(setSignupForm)}
                  placeholder="Admin credential required"
                  required
                />
              </div>

              <div className="form-grid">
                <SelectField
                  label="Account role"
                  name="role"
                  value={signupForm.role}
                  onChange={updateForm(setSignupForm)}
                  options={roleOptions}
                  required
                />
                <FormField
                  label="Full name"
                  name="name"
                  value={signupForm.name}
                  onChange={updateForm(setSignupForm)}
                  placeholder="Enter full name"
                  required
                />
              </div>

              <div className="form-grid">
                <FormField
                  label="Email"
                  name="email"
                  type="email"
                  value={signupForm.email}
                  onChange={updateForm(setSignupForm)}
                  placeholder="school.user@example.com"
                  required
                />
                <FormField
                  label="Username"
                  name="username"
                  value={signupForm.username}
                  onChange={updateForm(setSignupForm)}
                  placeholder="Choose a username"
                  required
                />
              </div>

              <div className="form-grid">
                <FormField
                  label="Password"
                  name="password"
                  type="password"
                  value={signupForm.password}
                  onChange={updateForm(setSignupForm)}
                  placeholder="Choose a password"
                  required
                />

                {signupForm.role === 'TEACHER' ? (
                  <>
                    <FormField
                      label="Phone number"
                      name="phoneNumber"
                      value={signupForm.phoneNumber}
                      onChange={updateForm(setSignupForm)}
                      placeholder="9000000001"
                      required
                    />
                    <FormField
                      label="Subjects"
                      name="subjects"
                      value={signupForm.subjects}
                      onChange={updateForm(setSignupForm)}
                      placeholder="Mathematics, Science"
                      required
                      help="Use comma-separated subject names."
                    />
                    <FormField
                      label="Max class level"
                      name="maxClassLevel"
                      type="number"
                      value={signupForm.maxClassLevel}
                      onChange={updateForm(setSignupForm)}
                      placeholder="10"
                    />
                  </>
                ) : null}

                {signupForm.role === 'STUDENT' ? (
                  <>
                    <FormField
                      label="Admission date"
                      name="admissionDate"
                      type="date"
                      value={signupForm.admissionDate}
                      onChange={updateForm(setSignupForm)}
                      required
                    />
                    <FormField
                      label="Class ID"
                      name="classId"
                      type="number"
                      value={signupForm.classId}
                      onChange={updateForm(setSignupForm)}
                      placeholder="Use the admin class ID"
                      required
                    />
                    <FormField
                      label="Category"
                      name="category"
                      value={signupForm.category}
                      onChange={updateForm(setSignupForm)}
                      placeholder="General / OBC / SC / ST"
                    />
                    <FormField
                      label="Gender"
                      name="gender"
                      value={signupForm.gender}
                      onChange={updateForm(setSignupForm)}
                      placeholder="Male / Female / Other"
                    />
                    <CheckboxField
                      label="RTE beneficiary"
                      name="rteBeneficiary"
                      checked={signupForm.rteBeneficiary}
                      onChange={updateForm(setSignupForm)}
                      help="Switch this on only if the student is under RTE."
                    />
                  </>
                ) : null}

                {signupForm.role === 'PARENT' ? (
                  <FormField
                    label="Phone number"
                    name="phoneNumber"
                    value={signupForm.phoneNumber}
                    onChange={updateForm(setSignupForm)}
                    placeholder="9999999999"
                    required
                  />
                ) : null}
              </div>

              <button type="submit" className="button button--primary button--full" disabled={busy}>
                {busy ? 'Creating account...' : 'Create account via admin APIs'}
              </button>
            </form>
          )}
        </div>
      </section>
    </div>
  );
}
