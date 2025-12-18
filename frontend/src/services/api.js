import axios from 'axios';

const API_BASE_URL = 'http://localhost:8000';

// Create axios instance
const api = axios.create({  //membuat instance axios baru dengan konfigurasi default
  baseURL: API_BASE_URL, //alamat backend kita
  headers: {
    'Content-Type': 'application/json', //data tambahan yang ikut fikirim dengan data body dikirim json
  },
});

/* Add token to requests automatically
   interceptor = penyusup yang bisa mengubah request atau response axios sebelum benar dikirim/diterima
*/
api.interceptors.request.use(    //setiap request yang akan dikirim akan menjalankan kode dibawahnya dulu
  (config) => {
    const token = localStorage.getItem('access_token'); //mengambil token dari localstorage (login)

    //daftar endpoint publik (yang tidak memerlukan token)
    const publicEndpoints = [
      '/api/auth/login/',
      '/api/auth/register/',
      '/api/auth/forgot-password/',
      '/api/auth/reset-password/',
      '/api/respond/',
    ];

    //cek apakah url request termasuk endpoint public
    const isPublic = publicEndpoints.some((endpoint) =>
      config.url.includes(endpoint)
    );

    //tambahkan token hanya jika bukan endpoint public
    if (token && !isPublic) {
      config.headers.Authorization = `Bearer ${token}`; //jika ada, maka masukan ke beare
    }
    return config;
  },
  (error) => {
    return Promise.reject(error); //jika eror saat mempersiapkan request maka balikik eror
  }
);

// Refresh token jika expire
//menambahkan interceptor response
api.interceptors.response.use(
  (response) => response, //jika request sukses maka di kembalikan response nya
  async (error) => { //jika eror 
    const originalRequest = error.config; //ambil ulang request yang gagal biar bisa dijalankan ulang jika perlu

    if (error.response?.status === 401 && !originalRequest._retry) { //cek apakah eror 401 (token expired) dan memastikan request belum pernah di retry
      originalRequest._retry = true; //supaya request gagal lagi kita engga refresh token terusan

      try {
        const refreshToken = localStorage.getItem('refresh_token'); //mengambil refresh token dari localstorae
        const response = await axios.post(`${API_BASE_URL}/api/auth/refresh/`, { //kirim request refresh ke backend
          refresh: refreshToken,
        });

        const { access } = response.data; //simpan access token baru
        localStorage.setItem('access_token', access); //simpan ke localstorage

        originalRequest.headers.Authorization = `Bearer ${access}`; //update request lama dengan token baru
        return api(originalRequest); //kirim ulang request yang gagal
      } catch (err) { //kalo masih eror hapus semua token dari localstorage dan pindahkan ke halaman login
        localStorage.removeItem('access_token');
        localStorage.removeItem('refresh_token');
        window.location.href = '/login';
        return Promise.reject(err);
      }
    }

    return Promise.reject(error); //kalo eror bukan 401 maka balikin seperti biasa.
  }
);

// Auth endpoints
export const authAPI = {
  login: (credentials) => api.post('/api/auth/login/', credentials), //credentials = objct berisi username dan password
  register: (userData) => api.post('/api/auth/register/', userData),
  refreshToken: (refresh) => api.post('/api/auth/refresh/', { refresh }),
  getProfile: () => api.get('/api/auth/profile/'),
  updateProfile: (data) => {
    const config = data instanceof FormData ? { //cek data yang kirim pakai formdata (profile)
      headers: {
        'Content-Type': 'multipart/form-data', //Kalau iya, ubah headers ke multipart
      },
    } : {}; //jika data biasa maka pakai default json
    return api.put('/api/auth/profile/', data, config);
  },
  changePassword: (data) => api.put('/api/auth/change-password/', data),
  forgotPassword: (email) => api.post('/api/auth/forgot-password/', { email }),
  resetPassword: (data) => api.post('/api/auth/reset-password/', data),
  getUsers: () => api.get('/api/auth/users/'),
};

// Team endpoints
export const teamAPI = {
  getAll: () => api.get('/api/auth/teams/'),
  getById: (id) => api.get(`/api/auth/teams/${id}/`),
  create: (data) => api.post('/api/auth/teams/', data),
  update: (id, data) => api.put(`/api/auth/teams/${id}/`, data),
  delete: (id) => api.delete(`/api/auth/teams/${id}/`),
};

// Team Member endpoints
export const teamMemberAPI = {
  getAll: () => api.get('/api/auth/team-members/'),
  getById: (id) => api.get(`/api/auth/team-members/${id}/`),
  create: (data) => api.post('/api/auth/team-members/', data),
  update: (id, data) => api.put(`/api/auth/team-members/${id}/`, data),
  delete: (id) => api.delete(`/api/auth/team-members/${id}/`),
};

// Survey endpoints
export const surveyAPI = {
  getAll: () => api.get('/api/surveys/surveys/'),
  getById: (id) => api.get(`/api/surveys/surveys/${id}/`),
  create: (data) => api.post('/api/surveys/surveys/', data),
  update: (id, data) => api.put(`/api/surveys/surveys/${id}/`, data),
  delete: (id) => api.delete(`/api/surveys/surveys/${id}/`),
  duplicate: (id) => api.post(`/api/surveys/surveys/${id}/duplicate/`),
};

// Respondent endpoints
export const respondentAPI = {
  getAll: () => api.get('/api/respondents/'),
  getById: (id) => api.get(`/api/respondents/${id}/`),
  create: (data) => api.post('/api/respondents/', data),
  update: (id, data) => api.put(`/api/respondents/${id}/`, data),
  delete: (id) => api.delete(`/api/respondents/${id}/`),

  //import excel
  importExcel: (formData) => {
    return api.post('/api/respondents/import-excel/', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
  },
  
  //download template
  downloadTemplate: () => {
    return api.get('/api/respondents/download-template/', {
      responseType: 'blob',
    });
  },
};

// Response endpoints
export const responseAPI = {
  getAll: () => api.get('/api/responses/'),
  getById: (id) => api.get(`/api/responses/${id}/`),
  create: (data) => api.post('/api/responses/', data),
  delete: (id) => api.delete(`/api/responses/${id}/`),
  export: (surveyId, exportType = 'csv') => {
    return api.get('/api/responses/export', {
      params: {
        survey_id: surveyId,
        type: exportType
      },
      responseType: exportType === 'json' ? 'json' : 'blob'
    });
  },
  analytics: (surveyId) => {
    return api.get('/api/responses/analytics', {params: {survey_id: surveyId}});
  },
};

// Question endpoints
export const questionAPI = {
  getAll: () => api.get('/api/surveys/questions/'),
  getById: (id) => api.get(`/api/surveys/questions/${id}/`),
  create: (data) => api.post('/api/surveys/questions/', data),
  update: (id, data) => api.put(`/api/surveys/questions/${id}/`, data),
  delete: (id) => api.delete(`/api/surveys/questions/${id}/`),
  
  setCondition: (questionId, data) => api.post(`/api/surveys/questions/${questionId}/condition/`, data),
  getConditionalQuestions: (surveyId, questionId) => {
    return api.get(`/api/surveys/surveys/${surveyId}/conditional-questions/`, {
      params: { question_id: questionId }
    });
  },
  checkOrder: (surveyId, data) => api.post(`/api/surveys/surveys/${surveyId}/check-order/`, data),
};

// Option endpoints
export const optionAPI = {
  getAll: () => api.get('/api/surveys/options/'),
  getById: (id) => api.get(`/api/surveys/options/${id}/`),
  create: (data) => api.post('/api/surveys/options/', data),
  update: (id, data) => api.put(`/api/surveys/options/${id}/`, data),
  delete: (id) => api.delete(`/api/surveys/options/${id}/`),
};

// Distribution endpoints
export const distributionAPI = {
  getAll: () => api.get('/api/distributions/'),
  getById: (id) => api.get(`/api/distributions/${id}/`),
  bulkCreate: (data) => api.post('/api/distributions/bulk_create/', data),
  create: (data) => api.post('/api/distributions/', data),
  update: (id, data) => api.patch(`/api/distributions/${id}/`, data),
  delete: (id) => api.delete(`/api/distributions/${id}/`),
};

//webhook endpoints
export const webhookAPI = {
  getAll: (queryParams='') => api.get(`/api/webhooks/${queryParams}`),
  getById: (id) => api.get(`/api/webhooks/${id}/`),
  create: (data) => api.post('/api/webhooks/', data),
  update: (id, data) => api.put(`/api/webhooks/${id}/`, data),
  delete: (id) => api.delete(`/api/webhooks/${id}/`),
};

// Survey Response (Access & Submit)
export const surveyResponseAPI = {
  // ✨ NEW: Check survey access (pre-verification)
  checkAccess: (token) => api.get(`/api/respond/${token}/check/`),
  
  // ✨ NEW: Verify dengan Google Sign-In
  verifyWithGoogle: (token, googleToken) => 
    api.post(`/api/respond/${token}/verify-google/`, { google_token: googleToken }),
  // Verify email manual (fallback)
  verifyEmail: (token, email) => 
    api.post(`/api/respond/${token}/verify/`, { email }),
  // Akses survei via token
  accessByToken: (token) => api.get(`/api/respond/${token}/`),
  // Kirim jawaban survei via token
  submitByToken: (token, data) => 
    api.post(`/api/respond/${token}/submit/`, data),
  // Akses survei publik (tanpa token)
  accessPublic: (surveyId) => 
    api.get('/api/respond/', {params: { survey_id: surveyId}}),
  // Kirim jawaban survei publik (tanpa token)
  submitPublic: (data) => api.post('/api/respond/submit/', data),
};

export const subscriptionAPI = {
  getOwnedTeams: () => api.get('/api/auth/teams/', { params: { role: 'owner' } }),
  getSubscriptionDetail: (teamId) => api.get(`/api/subscription/${teamId}/detail/`),
  updateSubscription: (teamId, data) => api.put(`/api/subscription/${teamId}/upgrade/`, data),
  paySubscription: (teamId) => api.post(`/api/subscription/${teamId}/pay/`),
  renewSubscription: (teamId) => api.put(`/api/subscription/${teamId}/renew/`),
  getTransactionHistory: (teamId) => api.get(`/api/subscription/${teamId}/transactions/`),
  getTransactionDetail: (teamId, transactionId) => api.get(`/api/subscription/${teamId}/transactions/${transactionId}/`),
};

//api key endpoint
export const apiKeyAPI = {
  getAll: (queryParams='') => api.get(`/api/apikey/${queryParams}`),
  getById: (id) => api.get(`/api/apikey/${id}/`),
  create: (data) => api.post('/api/apikey/', data),
  revoke: (id) => api.post(`/api/apikey/${id}/revoke/`),
  activate: (id) => api.post(`/api/apikey/${id}/activate/`),
  delete: (id) => api.delete(`/api/apikey/${id}/`)
};

export const surveyThemeAPI= {
  get: (surveyId) => api.get(`/api/surveys/surveys/${surveyId}/theme/`),
  update: (surveyId, data) => api.put(`/api/surveys/surveys/${surveyId}/theme/`, data),
};

export default api;