import { useState, useEffect } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { authAPI } from '../services/api';

const ResetPasswordPage = () => {
  const navigate = useNavigate(); //redirect halaman
  const { token } = useParams(); // Get token dari URL yang sudah kirim ke email
  const [formData, setFormData] = useState({ //object untuk menyimpan inputan
    newPassword: '',
    confirmPassword: ''
  });
  const [errors, setErrors] = useState({}); //menampilkan eror
  const [loading, setLoading] = useState(false); //menampilkan loading saat request sedang berjalan
  const [successMessage, setSuccessMessage] = useState(''); //menyimpan pesan success

  useEffect(() => {
    //cek apakah token kosong, undefined, atau null
    if (!token) {
      setErrors({ general: 'Token tidak valid. Silakan request reset password lagi.' });
    }
  }, [token]);

  const handleChange = (e) => { //event dari form input
    setFormData({
      ...formData, //ambil data default
      [e.target.name]: e.target.value //diganti dengan field yang isi oleh user
    });
    if (errors[e.target.name]) { //cek apakah ada eror untuk field yang sedang di ketik
      setErrors({
        ...errors, //salin semua eror lama
        [e.target.name]: '' //hapus eror untuk field yang sedang di isi
      });
    }
  };

  const validateForm = () => {
    const newErrors = {}; //menyimpan eror

    // Password validasi
    if (!formData.newPassword) { //cek apakah newpassword kosong
      newErrors.newPassword = 'Password baru wajib diisi';
    } else if (formData.newPassword.length < 8) { //cek apakah newpassword kurang dari 8
      newErrors.newPassword = 'Password minimal 8 karakter';
    }

    // Confirm password validation
    if (!formData.confirmPassword) { //cek apakah confirmpassword kosong 
      newErrors.confirmPassword = 'Konfirmasi password wajib diisi';
    } else if (formData.newPassword !== formData.confirmPassword) { //cek apakah confirmpassword = newpassword sama
      newErrors.confirmPassword = 'Password tidak cocok';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0; //ambil semua key(newerrors), jika >0 maka eror, jika =0 maka tidak eror
  };

  const handleSubmit = async (e) => {
    e.preventDefault(); //agar form tidak reload

    if (!validateForm()) { //cek apakah form valid atau engga
      return;
    }

    setLoading(true); //tampilkan loading saat proses berjalan
    setErrors({}); //tampilkan eror
    setSuccessMessage(''); //Kosongkan pesan sukses sebelum kirim request baru

    try {
      const response = await authAPI.resetPassword({ //kirim request ke backend
        token: token,
        new_password: formData.newPassword
      });

      setSuccessMessage(response.data.detail || 'Password berhasil direset! Mengalihkan ke halaman login...');
      
      // Redirect ke login setelah 2 detik
      setTimeout(() => {
        navigate('/login');
      }, 2000);

    } catch (err) { //menangkap eror dari backend
      if (err.response?.status === 400) { // Jika error dari backend punya status code 400 (Bad Request)
        if (err.response.data.detail?.includes('kadaluarsa')) { // Jika pesan error dari backend berisi kata "kadaluarsa"
          setErrors({ general: 'Token sudah kadaluarsa. Silakan request reset password lagi.' });
        } else if (err.response.data.detail?.includes('tidak valid')) { // Jika pesan error dari backend berisi kata "tidak valid"
          setErrors({ general: 'Token tidak valid. Silakan request reset password lagi.' });
        } else {
          setErrors({ general: err.response.data.detail }); // Jika error 400 tapi detailnya beda → tampilkan langsung isi dari backend
        }
      } else if (err.response?.data?.new_password) { // Jika backend mengirim error khusus untuk field "new_password"
        setErrors({ 
          newPassword: Array.isArray(err.response.data.new_password) 
            ? err.response.data.new_password[0] //jika bentuk erro array maka ambil index 0
            : err.response.data.new_password // jika bentuk erorr string maka ditampilkan
        });
      } else {
        setErrors({ general: 'Terjadi kesalahan. Silakan coba lagi.' });
      }
    } finally {
      setLoading(false); // Apapun hasilnya (sukses/gagal), hentikan indikator loading
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-indigo-100 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-md w-full space-y-8">
        {/* Header */}
        <div className="text-center">
          <div className="flex justify-center mb-4">
            <div className="w-16 h-16 bg-indigo-600 rounded-xl flex items-center justify-center shadow-lg">
              <svg className="w-10 h-10 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
              </svg>
            </div>
          </div>
          <h2 className="text-3xl font-bold text-gray-900">
            Reset Password
          </h2>
          <p className="mt-2 text-sm text-gray-600">
            Masukkan password baru Anda
          </p>
        </div>

        {/* Form Card */}
        <div className="bg-white rounded-2xl shadow-xl p-8">
          <form className="space-y-5" onSubmit={handleSubmit}>
            {/* Success Message */}
            {successMessage && (
              <div className="bg-green-50 border border-green-200 text-green-700 px-4 py-3 rounded-lg text-sm">
                <div className="flex items-start">
                  <svg className="w-5 h-5 mr-2 flex-shrink-0 mt-0.5" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                  </svg>
                  <span>{successMessage}</span>
                </div>
              </div>
            )}

            {/* General Error */}
            {errors.general && (
              <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">
                <div className="flex items-start">
                  <svg className="w-5 h-5 mr-2 flex-shrink-0 mt-0.5" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                  </svg>
                  <span>{errors.general}</span>
                </div>
              </div>
            )}

            {/* New Password Field */}
            <div>
              <label htmlFor="newPassword" className="block text-sm font-medium text-gray-700 mb-2">
                Password Baru
              </label>
              <input
                id="newPassword"
                name="newPassword"
                type="password"
                value={formData.newPassword}
                onChange={handleChange}
                disabled={!!errors.general}
                className={`appearance-none relative block w-full px-4 py-3 border ${
                  errors.newPassword ? 'border-red-300' : 'border-gray-300'
                } rounded-lg placeholder-gray-400 text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition duration-150 disabled:bg-gray-100 disabled:cursor-not-allowed`}
                placeholder="Minimal 8 karakter"
              />
              {errors.newPassword && (
                <p className="mt-1 text-sm text-red-600">{errors.newPassword}</p>
              )}
            </div>

            {/* Confirm Password Field */}
            <div>
              <label htmlFor="confirmPassword" className="block text-sm font-medium text-gray-700 mb-2">
                Konfirmasi Password Baru
              </label>
              <input
                id="confirmPassword"
                name="confirmPassword"
                type="password"
                value={formData.confirmPassword}
                onChange={handleChange}
                disabled={!!errors.general}
                className={`appearance-none relative block w-full px-4 py-3 border ${
                  errors.confirmPassword ? 'border-red-300' : 'border-gray-300'
                } rounded-lg placeholder-gray-400 text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition duration-150 disabled:bg-gray-100 disabled:cursor-not-allowed`}
                placeholder="Masukkan ulang password baru"
              />
              {errors.confirmPassword && (
                <p className="mt-1 text-sm text-red-600">{errors.confirmPassword}</p>
              )}
            </div>

            {/* Password Requirements Info */}
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
              <p className="text-xs text-blue-800 font-medium mb-1">Password harus:</p>
              <ul className="text-xs text-blue-700 space-y-1 ml-4">
                <li className="list-disc">Minimal 8 karakter</li>
                <li className="list-disc">Kombinasi huruf dan angka direkomendasikan</li>
              </ul>
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              disabled={loading || !!errors.general}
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
                'Reset Password'
              )}
            </button>
          </form>

          {/* Back to Login */}
          <div className="mt-6 text-center">
            <Link 
              to="/login" 
              className="inline-flex items-center text-sm font-medium text-indigo-600 hover:text-indigo-500 transition duration-150"
            >
              <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
              </svg>
              Kembali ke halaman login
            </Link>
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

export default ResetPasswordPage;