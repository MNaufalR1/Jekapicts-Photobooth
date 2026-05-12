import React from "react";
import "@/App.css";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { ThemeProvider } from "@/contexts/ThemeContext";
import { AuthProvider } from "@/contexts/AuthContext";
import { SessionProvider } from "@/contexts/SessionContext";
import { Toaster } from "@/components/ui/sonner";
import Navbar from "@/components/Navbar";
import Landing from "@/pages/Landing";
import Start from "@/pages/Start";
import Booth from "@/pages/Booth";
import Editor from "@/pages/Editor";
import Result from "@/pages/Result";
import Share from "@/pages/Share";
import Gallery from "@/pages/Gallery";
import Templates from "@/pages/Templates";
import AdminLogin from "@/pages/admin/AdminLogin";
import AdminLayout from "@/pages/admin/AdminLayout";
import AdminDashboard from "@/pages/admin/AdminDashboard";
import AdminPhotos from "@/pages/admin/AdminPhotos";
import AdminTemplates from "@/pages/admin/AdminTemplates";
import AdminEvents from "@/pages/admin/AdminEvents";
import AdminAssets from "@/pages/admin/AdminAssets";

function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <SessionProvider>
          <BrowserRouter>
            <div className="App">
              <Navbar />
              <Routes>
                <Route path="/" element={<Landing />} />
                <Route path="/start" element={<Start />} />
                <Route path="/booth" element={<Booth />} />
                <Route path="/editor" element={<Editor />} />
                <Route path="/result" element={<Result />} />
                <Route path="/share/:token" element={<Share />} />
                <Route path="/gallery" element={<Gallery />} />
                <Route path="/templates" element={<Templates />} />
                <Route path="/admin/login" element={<AdminLogin />} />
                <Route path="/admin" element={<AdminLayout />}>
                  <Route index element={<AdminDashboard />} />
                  <Route path="photos" element={<AdminPhotos />} />
                  <Route path="templates" element={<AdminTemplates />} />
                  <Route path="events" element={<AdminEvents />} />
                  <Route path="assets" element={<AdminAssets />} />
                </Route>
              </Routes>
              <Toaster richColors position="top-center" />
            </div>
          </BrowserRouter>
        </SessionProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}

export default App;
