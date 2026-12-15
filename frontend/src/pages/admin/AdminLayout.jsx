import React from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { useApp } from '../../context/AppContext';
import './admin.css';

export default function AdminLayout() {
  const { user } = useApp();

  if (!user) {
    return (
      <main className="adm-wrap"><div className="adm-inner">
        <div className="adm-card"><h1 className="display-sm">Please log in</h1>
          <p style={{ margin: '1rem 0' }}>Log in with the owner account to open the admin panel.</p>
          <Link to="/auth" className="btn btn-primary">Log in</Link></div>
      </div></main>
    );
  }
  if (user.role !== 'admin') {
    return (
      <main className="adm-wrap"><div className="adm-inner">
        <div className="adm-card"><h1 className="display-sm">Admins only</h1>
          <p style={{ margin: '1rem 0' }}>This account does not have access to the admin panel.</p>
          <Link to="/" className="btn btn-outline">Back to store</Link></div>
      </div></main>
    );
  }

  const cls = ({ isActive }) => `adm-tab ${isActive ? 'active' : ''}`;
  return (
    <main className="adm-wrap">
      <div className="adm-inner">
        <nav className="adm-tabs">
          <NavLink end to="/admin" className={cls}>Dashboard</NavLink>
          <NavLink to="/admin/products" className={cls}>Products</NavLink>
          <NavLink to="/admin/orders" className={cls}>Orders</NavLink>
          <Link to="/" className="adm-tab push">View store ↗</Link>
        </nav>
        <Outlet />
      </div>
    </main>
  );
}
