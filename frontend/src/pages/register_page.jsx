import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { authAPI } from '../services/api';

const RegisterPage = () => {
  const navigate = useNavigate(); //navigate untuk redirect ke halaman lain setelah register
  const [formData, setFormData] = useState({ //object untuk menyimpan inputan dari form
    username: '',
    email: '',
    password: '',
    confirmPassword: ''
  });
  const [errors, setErrors] = useState({}); //untuk mengambilkan eror
  const [loading, setLoading] = useState(false); //boolean untuk proses registrasi
  const [successMessage, setSuccessMessage] = useState(''); //untuk memberikan pesan jika berhasil

  const handleChange = (e) => { //event untuk input form
    setFormData({
      ...formData, //ambil data default
      [e.target.name]: e.target.value //ubah dengan fields yang di isi oleh user
    });
    // Clear error for this field when user types
    if (errors[e.target.name]) { //cek apakah field name yang sedang diketik eror
      setErrors({
        ...errors, //salin eror lama
        [e.target.name]: '' //hapus eror untuk field yang baru di kerik
      });
    }
  };

  const validateForm = () => {
    const newErrors = {}; //object kosong akan di isi dengan pesan eror

    // validasi username
    if (!formData.username.trim()) { //jika username kosong atau ada spasi
      newErrors.username = 'Username wajib diisi'; 
    } else if (formData.username.length < 3) { //jika username kurang dari 3 panjangnya
      newErrors.username = 'Username minimal 3 karakter';
    }

    // email validasi
    if (!formData.email.trim()) {
      newErrors.email = 'Email wajib diisi';
    } else if (!/\S+@\S+\.\S+/.test(formData.email)) {
      newErrors.email = 'Format email tidak valid';
    }

    // password validasi
    if (!formData.password) {
      newErrors.password = 'Password wajib diisi';
    } else if (formData.password.length < 8) {
      newErrors.password = 'Password minimal 8 karakter';
    }

    // Confirm password validasi
    if (!formData.confirmPassword) {
      newErrors.confirmPassword = 'Konfirmasi password wajib diisi';
    } else if (formData.password !== formData.confirmPassword) {
      newErrors.confirmPassword = 'Password tidak cocok';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0; //ambi semua keys (newErrors) jika ada eror maka >0, jika tdk eror maka = 0
  };

  const handleSubmit = async (e) => { 
    e.preventDefault(); //agar form tidak reload page
    
    if (!validateForm()) { //apakah semua field valid
      return;
    }

    setLoading(true); //tampilkan indikator loading
    setErrors({}); //kosongkan eror lama
    setSuccessMessage(''); //kosongkan pesan sukses lama

    try {
      await authAPI.register({ //kirim request ke backend register
        username: formData.username,
        email: formData.email,
        password: formData.password
      });

      setSuccessMessage('Registrasi berhasil! Mengalihkan ke halaman login...');
      
      // Redirect ke halaman login setelah 2 detik
      setTimeout(() => {
        navigate('/login');
      }, 2000);

    } catch (err) {
      if (err.response?.data) {
        const backendErrors = err.response.data; //ambil pesan eror dari server
        const newErrors = {}; //untuk menampung pesan eror

        // handle eror format dari backend
        if (backendErrors.username) {
          newErrors.username = Array.isArray(backendErrors.username) //cek eror apakah array
            ? backendErrors.username[0] //jika array maka ambil index ke 0
            : backendErrors.username; //jika bukan array(string) langsung pakai
        }
        if (backendErrors.email) {
          newErrors.email = Array.isArray(backendErrors.email) 
            ? backendErrors.email[0] 
            : backendErrors.email;
        }
        if (backendErrors.password) {
          newErrors.password = Array.isArray(backendErrors.password) 
            ? backendErrors.password[0] 
            : backendErrors.password;
        }
        if (backendErrors.detail) {
          newErrors.general = backendErrors.detail;
        }

        setErrors(newErrors);
      } else {
        setErrors({ general: 'Terjadi kesalahan. Silakan coba lagi.' });
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-indigo-100 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-md w-full space-y-8">
        {/* Header */}
        <div className="text-center">
          <div className="flex justify-center">
            <img
              src="/logo_project_insight.png"
              alt="Project Insight Logo"
              className="w-32 h-32 object-contain drop-shadow-lg -mb-2"
            />
          </div>
          <h2 className="text-3xl font-bold text-gray-900">
            Project Insight
          </h2>
          <p className="mt-1 text-sm text-gray-600">
            Daftar Sekarang
          </p>
        </div>

        {/* Form Card */}
        <div className="bg-white rounded-2xl shadow-xl p-8">
          <form className="space-y-5" onSubmit={handleSubmit}>
            {/* Success Message */}
            {successMessage && (
              <div className="bg-green-50 border border-green-200 text-green-700 px-4 py-3 rounded-lg text-sm">
                {successMessage}
              </div>
            )}

            {/* General Error */}
            {errors.general && (
              <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">
                {errors.general}
              </div>
            )}

            {/* Username Field */}
            <div>
              <label htmlFor="username" className="block text-sm font-medium text-gray-700 mb-2">
                Username
              </label>
              <input
                id="username"
                name="username"
                type="text"
                value={formData.username}
                onChange={handleChange}
                className={`appearance-none relative block w-full px-4 py-3 border ${
                  errors.username ? 'border-red-300' : 'border-gray-300'
                } rounded-lg placeholder-gray-400 text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition duration-150`}
                placeholder="Masukkan username"
              />
              {errors.username && (
                <p className="mt-1 text-sm text-red-600">{errors.username}</p>
              )}
            </div>

            {/* Email Field */}
            <div>
              <label htmlFor="email" className="block text-sm font-medium text-gray-700 mb-2">
                Email
              </label>
              <input
                id="email"
                name="email"
                type="email"
                value={formData.email}
                onChange={handleChange}
                className={`appearance-none relative block w-full px-4 py-3 border ${
                  errors.email ? 'border-red-300' : 'border-gray-300'
                } rounded-lg placeholder-gray-400 text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition duration-150`}
                placeholder="contoh@email.com"
              />
              {errors.email && (
                <p className="mt-1 text-sm text-red-600">{errors.email}</p>
              )}
            </div>

            {/* Password Field */}
            <div>
              <label htmlFor="password" className="block text-sm font-medium text-gray-700 mb-2">
                Password
              </label>
              <input
                id="password"
                name="password"
                type="password"
                value={formData.password}
                onChange={handleChange}
                className={`appearance-none relative block w-full px-4 py-3 border ${
                  errors.password ? 'border-red-300' : 'border-gray-300'
                } rounded-lg placeholder-gray-400 text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition duration-150`}
                placeholder="Minimal 8 karakter"
              />
              {errors.password && (
                <p className="mt-1 text-sm text-red-600">{errors.password}</p>
              )}
            </div>

            {/* Confirm Password Field */}
            <div>
              <label htmlFor="confirmPassword" className="block text-sm font-medium text-gray-700 mb-2">
                Konfirmasi Password
              </label>
              <input
                id="confirmPassword"
                name="confirmPassword"
                type="password"
                value={formData.confirmPassword}
                onChange={handleChange}
                className={`appearance-none relative block w-full px-4 py-3 border ${
                  errors.confirmPassword ? 'border-red-300' : 'border-gray-300'
                } rounded-lg placeholder-gray-400 text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition duration-150`}
                placeholder="Masukkan ulang password"
              />
              {errors.confirmPassword && (
                <p className="mt-1 text-sm text-red-600">{errors.confirmPassword}</p>
              )}
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              disabled={loading}
              className="w-full flex justify-center py-3 px-4 border border-transparent rounded-lg shadow-sm text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed transition duration-150"
            >
              {loading ? (
                <div className="flex items-center">
                  <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  Memproses...
                </div>
              ) : (
                'Daftar'
              )}
            </button>
          </form>

          {/* Login Link */}
          <div className="mt-6 text-center">
            <p className="text-sm text-gray-600">
              Sudah punya akun?{' '}
              <Link 
                to="/login" 
                className="font-medium text-indigo-600 hover:text-indigo-500 transition duration-150"
              >
                Masuk di sini
              </Link>
            </p>
          </div>
        </div>

        {/* Footer */}
        <p className="text-center text-xs text-gray-500">
          © 2025 Project Insight. All rights reserved.
        </p>
      </div>
    </div>
  );
};

export default RegisterPage;