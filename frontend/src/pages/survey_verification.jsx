import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { GoogleOAuthProvider, GoogleLogin } from '@react-oauth/google';
import { surveyResponseAPI } from '../services/api';

function SurveyVerification() {
  const { token } = useParams();
  const navigate = useNavigate();
  
  const [surveyData, setSurveyData] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);
  const [expectedEmail, setExpectedEmail] = useState('');

  const GOOGLE_CLIENT_ID = process.env.REACT_APP_GOOGLE_CLIENT_ID;

  useEffect(() => {
    checkSurveyAccess();
  }, [token]);

  const checkSurveyAccess = async () => {
    try {
      const response = await surveyResponseAPI.checkAccess(token);
      
      if (response.data.valid) {
        setExpectedEmail(response.data.expected_email);
        setLoading(false);
      }
    } catch (err) {
      console.error('Check access error:', err);
      setError(err.response?.data?.detail || 'Link survey tidak valid');
      setLoading(false);
    }
  };

  const handleGoogleSuccess = async (credentialResponse) => {
    setLoading(true);
    setError(null);

    try {
        console.log('🔐 Sending Google token to backend...');
        
        const response = await surveyResponseAPI.verifyWithGoogle(
        token, 
        credentialResponse.credential
        );

        console.log('✅ Verification response:', response.data);

        if (response.data.verified) {
        // ✅ Simpan data ke sessionStorage
        sessionStorage.setItem('verified_email', response.data.respondent_email);
        sessionStorage.setItem('survey_token', token);
        sessionStorage.setItem('survey_data', JSON.stringify(response.data.survey)); // ← Simpan survey data
        
        console.log('📦 Stored in sessionStorage:', {
            email: response.data.respondent_email,
            token: token,
            survey: response.data.survey.title
        });
        
        // ✅ Redirect ke form dengan delay kecil
        setTimeout(() => {
            navigate(`/survey/${token}/form`, { 
            state: { 
                survey: response.data.survey,
                verifiedEmail: response.data.respondent_email 
            } 
            });
        }, 300);
        }
    } catch (err) {
        console.error('❌ Verification error:', err);
        const errorData = err.response?.data;
        
        if (errorData?.error_code === 'EMAIL_MISMATCH') {
        setError(
            `❌ Email Google Anda (${errorData.google_email}) tidak sesuai dengan penerima survey.\n\n` +
            `📧 Harap login dengan: ${errorData.expected_email}`
        );
        } else if (errorData?.error_code === 'GOOGLE_EMAIL_NOT_VERIFIED') {
        setError('❌ Email Google Anda belum terverifikasi. Silakan verifikasi email di akun Google Anda terlebih dahulu.');
        } else if (errorData?.error_code === 'SURVEY_CLOSED') {
        setError('❌ Survey sudah ditutup dan tidak menerima respons baru.');
        } else if (errorData?.error_code === 'ALREADY_SUBMITTED') {
        setError('✅ Anda sudah pernah mengisi survey ini sebelumnya.');
        } else {
        setError(errorData?.detail || 'Gagal memverifikasi email. Silakan coba lagi.');
        }
    } finally {
        setLoading(false);
    }
    };

  const handleGoogleError = () => {
    console.error('Google login failed');
    setError('❌ Gagal login dengan Google. Silakan coba lagi.');
  };

  const handleManualVerification = async (email) => {
    setLoading(true);
    setError(null);

    try {
      const response = await surveyResponseAPI.verifyEmail(token, email);

      if (response.data.verified) {
        setSurveyData(response.data.survey);
        sessionStorage.setItem('verified_email', email);
        sessionStorage.setItem('survey_token', token);
        navigate(`/survey/${token}/form`);
      }
    } catch (err) {
      console.error('Manual verification error:', err);
      const errorData = err.response?.data;
      setError(errorData?.detail || 'Email tidak valid');
    } finally {
      setLoading(false);
    }
  };

  // Loading state
  if (loading && !error) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-gray-50">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Memuat...</p>
        </div>
      </div>
    );
  }

  // Error state
  if (error && !surveyData) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-gray-50 px-4">
        <div className="max-w-md w-full bg-white rounded-lg shadow-lg p-8">
          <div className="text-center">
            <div className="text-6xl mb-4">⚠️</div>
            <h2 className="text-2xl font-bold text-gray-800 mb-4">Akses Ditolak</h2>
            <p className="text-gray-600 whitespace-pre-line">{error}</p>
            <button
              onClick={() => window.location.reload()}
              className="mt-6 px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition"
            >
              Coba Lagi
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Verification screen
  return (
    <GoogleOAuthProvider clientId={GOOGLE_CLIENT_ID}>
      <div className="flex items-center justify-center min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 px-4">
        <div className="max-w-md w-full bg-white rounded-2xl shadow-xl p-8">
          {/* Header */}
          <div className="text-center mb-8">
            <div className="text-6xl mb-4">🔐</div>
            <h1 className="text-3xl font-bold text-gray-800 mb-2">
              Verifikasi Email
            </h1>
            <p className="text-gray-600">
              Untuk melanjutkan survey, silakan login dengan Google
            </p>
          </div>

          {/* Expected Email */}
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-6">
            <p className="text-sm text-gray-600 mb-1">Email yang diharapkan:</p>
            <p className="text-lg font-semibold text-blue-800">{expectedEmail}</p>
          </div>

          {/* Google Sign-In Button */}
          <div className="flex justify-center mb-6">
            <GoogleLogin
              onSuccess={handleGoogleSuccess}
              onError={handleGoogleError}
              useOneTap={true}
              auto_select={true}
              theme="filled_blue"
              size="large"
              text="signin_with"
              shape="rectangular"
              width="320"
            />
          </div>

          {/* Divider */}
          <div className="relative my-6">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-gray-300"></div>
            </div>
            <div className="relative flex justify-center text-sm">
              <span className="px-4 bg-white text-gray-500">atau</span>
            </div>
          </div>

          {/* Manual Email Form */}
          <ManualEmailForm onSubmit={handleManualVerification} loading={loading} />

          {/* Info */}
          <div className="mt-6 text-center">
            <p className="text-xs text-gray-500">
              🔒 Email Anda akan diverifikasi untuk keamanan
            </p>
          </div>
        </div>
      </div>
    </GoogleOAuthProvider>
  );
}

// Fallback: Manual email input
function ManualEmailForm({ onSubmit, loading }) {
  const [email, setEmail] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    if (email.trim()) {
      onSubmit(email.trim());
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <label htmlFor="email" className="block text-sm font-medium text-gray-700 mb-2">
          Atau masukkan email secara manual
        </label>
        <input
          id="email"
          type="email"
          placeholder="nama@email.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
          disabled={loading}
          className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition disabled:bg-gray-100"
        />
      </div>
      <button
        type="submit"
        disabled={loading}
        className="w-full py-3 bg-gray-800 text-white rounded-lg hover:bg-gray-900 transition font-medium disabled:bg-gray-400 disabled:cursor-not-allowed"
      >
        {loading ? 'Memverifikasi...' : 'Verifikasi Manual'}
      </button>
    </form>
  );
}

export default SurveyVerification;