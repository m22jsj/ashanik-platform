import { Route, Routes } from "react-router-dom";
import Layout from "./components/Layout";
import Protected from "./components/Protected";
import Home from "./pages/Home";
import Browse from "./pages/Browse";
import ProjectDetail from "./pages/ProjectDetail";
import ProductDetail from "./pages/ProductDetail";
import { ForgotPassword, Login, Register, ResetPassword } from "./pages/AuthPages";
import Account from "./pages/Account";
import { Cart, Checkout, Favorites, MyOrders } from "./pages/Shopping";
import Dashboard from "./pages/Dashboard";
import SellerOrders from "./pages/SellerOrders";
import SellerMarketing from "./pages/SellerMarketing";
import ProjectForm from "./pages/ProjectForm";
import ProductForm from "./pages/ProductForm";
import Admin from "./pages/Admin";

const seller = ["owner", "admin"] as const;
const S = ({ children }: { children: JSX.Element }) => <Protected roles={[...seller]}>{children}</Protected>;

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Home />} />
        <Route path="browse" element={<Browse />} />
        <Route path="projects/:id" element={<ProjectDetail />} />
        <Route path="products/:id" element={<ProductDetail />} />
        <Route path="login" element={<Login />} />
        <Route path="register" element={<Register />} />
        <Route path="forgot-password" element={<ForgotPassword />} />
        <Route path="reset-password" element={<ResetPassword />} />
        <Route path="account" element={<Protected><Account /></Protected>} />
        <Route path="cart" element={<Protected><Cart /></Protected>} />
        <Route path="checkout" element={<Protected><Checkout /></Protected>} />
        <Route path="orders" element={<Protected><MyOrders /></Protected>} />
        <Route path="favorites" element={<Protected><Favorites /></Protected>} />
        <Route path="dashboard" element={<S><Dashboard /></S>} />
        <Route path="dashboard/orders" element={<S><SellerOrders /></S>} />
        <Route path="dashboard/marketing" element={<S><SellerMarketing /></S>} />
        <Route path="dashboard/projects/new" element={<S><ProjectForm /></S>} />
        <Route path="dashboard/projects/:id/edit" element={<S><ProjectForm /></S>} />
        <Route path="dashboard/projects/:projectId/products/new" element={<S><ProductForm /></S>} />
        <Route path="dashboard/products/:id/edit" element={<S><ProductForm /></S>} />
        <Route path="admin" element={<Protected roles={["admin"]}><Admin /></Protected>} />
        <Route path="*" element={<p className="empty">الصفحة غير موجودة.</p>} />
      </Route>
    </Routes>
  );
}
