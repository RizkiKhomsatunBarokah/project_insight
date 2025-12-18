import { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import DashboardLayout from '../components/DashboardLayout';
import api from '../services/api';
import Swal from 'sweetalert2';

const SurveyThemeEditor = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [survey, setSurvey] = useState(null);
  const [showPreview, setShowPreview] = useState(true);
  
  //tema default
  const [themeData, setThemeData] = useState({
    primary_color: '#4f46e5',
    background_color: '#ffffff',
    text_color: '#000000',
    logo: null,
    font_family: 'Inter'
  });

  const [logoPreview, setLogoPreview] = useState(null); //simpan url preview logo
  const [logoFile, setLogoFile] = useState(null); //simpan file logo
  const [removeLogo, setRemoveLogo] = useState(false)

  const selectedTeamRole = localStorage.getItem('selected_team_role'); //ambil role user di tim dari local

  // Owner bisa lihat (read-only), Manager bisa edit
  const isReadOnly = selectedTeamRole !== 'manager';

  useEffect(() => {
    // Owner dan Manager bisa akses halaman ini
    if (!selectedTeamRole || selectedTeamRole === 'integrator') {
      navigate('/surveys/list');
    } else {
      fetchData();
    }
  }, [id, selectedTeamRole, navigate]);

  const fetchData = async () => {
    try {
      setLoading(true);
      
      //ambil data survey berdasarkan id
      const surveyRes = await api.get(`/api/surveys/surveys/${id}/`);
      setSurvey(surveyRes.data);

      //ambil data tema survey
      try {
        const themeRes = await api.get(`/api/surveys/surveys/${id}/theme/`);
        setThemeData(themeRes.data);
        if (themeRes.data.logo) {
          setLogoPreview(themeRes.data.logo);
        }
      } catch (error) {
        console.log('Theme belum dibuat, menggunakan default');
      }
    } catch (error) {
      console.error('Error fetching data:', error);
      Swal.fire({
        title: 'Error!',
        text: 'Gagal memuat data survey',
        icon: 'error',
        confirmButtonText: 'OK'
      });
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (field, value) => {
    if (isReadOnly) return; //jangan ubah data jika read_only
    setThemeData(prev => ({ ...prev, [field]: value }));//update field tertentu di theme
  };

  const handleLogoChange = (e) => {
    if (isReadOnly) return; //jangan di ubah jika read-only
    
    const file = e.target.files[0]; //ambil file logo dari inputan
    if (file) {
      if (file.size > 2 * 1024 * 1024) { //batas ukuran file 2MB
        Swal.fire({
          title: 'File Terlalu Besar!',
          text: 'Ukuran maksimal file adalah 2MB',
          icon: 'warning',
          confirmButtonText: 'OK'
        });
        return;
      }
      
      const reader = new FileReader(); //mengggunakan fileReader untuk previeew logo
      reader.onloadend = () => {
        setLogoPreview(reader.result); //tampilkan preview logo
        setLogoFile(file); //simpan file untuk dikirim ke server
        setRemoveLogo(false);
      };
      reader.readAsDataURL(file); //ubah file jadi base64 untuk preview
    }
  };

  const handleRemoveLogo = () => {
    if (isReadOnly) return;
    
    setLogoPreview(null); //hapus logo dari preview
    setLogoFile(null); //hapus logo dari state
    setRemoveLogo(true);
    setThemeData(prev => ({ ...prev, logo: null }));
  };

  const handleSave = async () => {
    if (isReadOnly) {
      Swal.fire({
        title: 'Akses Ditolak',
        text: 'Hanya manager yang bisa mengubah tema survey.',
        icon: 'warning',
        confirmButtonText: 'OK'
      });
      return;
    }

    setSaving(true);
    try {
      const formData = new FormData(); //buat formFata untuk kirim data termasuk file ke backend
      formData.append('primary_color', themeData.primary_color);
      formData.append('background_color', themeData.background_color);
      formData.append('text_color', themeData.text_color);
      formData.append('font_family', themeData.font_family);

      if (removeLogo){
        formData.append('remove_logo', 'true');
      }
      else if (logoFile){
        formData.append('logo', logoFile);
      }

      await api.put(`/api/surveys/surveys/${id}/theme/`, formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });

      await Swal.fire({
        title: 'Berhasil!',
        text: 'Tema survey berhasil disimpan',
        icon: 'success',
        confirmButtonText: 'OK'
      });
      //reset state
      setRemoveLogo(false);
      setLogoFile(null);
      
      navigate(`/surveys/${id}`);
    } catch (error) {
      console.error('Error saving theme:', error);
      
      const errorData = error.response?.data;
      
      // Handle expired subscription
      if (errorData?.expired) {
        await Swal.fire({
          title: 'Gagal!',
          text: errorData.detail || 'Paket anda telah berakhir. Silahkan perpanjang subscription.',
          icon: 'warning',
          confirmButtonText: 'Tutup',
          customClass: {confirmButton: 'swal-error-btn'},
        });
        return;
      }
      
      // Handle feature not available
      if (errorData?.feature_not_available) {
        await Swal.fire({
          title: 'Gagal!',
          text: errorData.detail || 'Paket anda tidak memiliki akses ke fitur ini. Silahkan upgrade paket anda',
          icon: 'error',
          confirmButtonText: 'Tutup',
          customClass: {confirmButton: 'swal-error-btn'}
        });
        return;
      }
      
      // Generic error
      await Swal.fire({
        title: 'Gagal!',
        text: errorData?.detail || 'Terjadi kesalahan saat menyimpan tema',
        icon: 'error',
        confirmButtonText: 'OK'
      });
    } finally {
      setSaving(false);
    }
  };

  const fontOptions = [
    'Inter',
    'Roboto',
    'Open Sans',
    'Lato',
    'Montserrat',
    'Poppins',
    'Raleway',
    'Ubuntu',
    'Nunito'
  ];

  //tema yang siap dipakai
  const presetThemes = [
    {
      name: 'Default Blue',
      primary_color: '#4f46e5',
      background_color: '#ffffff',
      text_color: '#000000'
    },
    {
      name: 'Ocean Green',
      primary_color: '#059669',
      background_color: '#f0fdfa',
      text_color: '#064e3b'
    },
    {
      name: 'Sunset Orange',
      primary_color: '#ea580c',
      background_color: '#fff7ed',
      text_color: '#7c2d12'
    },
    {
      name: 'Royal Purple',
      primary_color: '#7c3aed',
      background_color: '#faf5ff',
      text_color: '#4c1d95'
    },
    {
      name: 'Dark Mode',
      primary_color: '#6366f1',
      background_color: '#1f2937',
      text_color: '#f9fafb'
    }
  ];

  const applyPreset = (preset) => {
    if (isReadOnly) return;
    
    setThemeData(prev => ({ //ganti warna sesuai preset yang dipilih
      ...prev,
      primary_color: preset.primary_color,
      background_color: preset.background_color,
      text_color: preset.text_color
    }));
  };

  if (loading) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center h-64">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600 mx-auto"></div>
            <p className="mt-4 text-gray-600">Memuat data...</p>
          </div>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="max-w-7xl mx-auto">
        {/* Read-Only Banner for Owner */}
        {isReadOnly && (
          <div className="mb-4 bg-blue-50 border-l-4 border-blue-400 p-4 rounded">
            <div className="flex items-start">
              <svg className="h-6 w-6 text-blue-400 mr-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <div>
                <h3 className="text-sm font-medium text-blue-800">Mode Lihat Saja</h3>
                <p className="mt-1 text-sm text-blue-700">
                  Anda melihat tema survey dalam mode <strong>read-only</strong>. Hanya manager yang dapat mengubah tema survey.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Header */}
        <div className="mb-6">
          <Link
            to={`/surveys/${id}`}
            className="inline-flex items-center text-gray-600 hover:text-gray-900 mb-3"
          >
            <svg className="w-5 h-5 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
            Kembali ke Survey
          </Link>
          
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold text-gray-900">
                🎨 Custom Branding
                {isReadOnly && <span className="text-base text-gray-500 ml-2">(Read-Only)</span>}
              </h1>
              <p className="text-gray-600 mt-1">
                {isReadOnly 
                  ? 'Lihat tampilan custom branding survey' 
                  : 'Sesuaikan tampilan survey dengan identitas brand Anda'}
              </p>
              <p className="text-sm text-gray-500 mt-1">Survey: <strong>{survey?.title}</strong></p>
            </div>
            <button
              onClick={() => setShowPreview(!showPreview)}
              className="inline-flex items-center px-4 py-2 bg-white text-gray-700 rounded-lg hover:bg-gray-50 shadow-sm border border-gray-200"
            >
              <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
              </svg>
              {showPreview ? 'Sembunyikan' : 'Tampilkan'} Preview
            </button>
          </div>

          {/* Preset Themes */}
          {!isReadOnly && (
            <div className="bg-white rounded-lg shadow-sm p-4 border border-gray-200 mt-4">
              <p className="text-sm font-medium text-gray-700 mb-3">🎭 Tema Preset:</p>
              <div className="flex flex-wrap gap-2">
                {presetThemes.map((preset, index) => (
                  <button
                    key={index}
                    onClick={() => applyPreset(preset)}
                    className="px-3 py-1.5 rounded-lg text-sm font-medium transition-all hover:scale-105 text-white"
                    style={{ backgroundColor: preset.primary_color }}
                  >
                    {preset.name}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Editor Panel */}
          <div className="space-y-6">
            {/* Logo Upload */}
            <div className="bg-white rounded-lg shadow-sm p-6">
              <h2 className="text-lg font-semibold text-gray-900 mb-4 flex items-center">
                <svg className="w-5 h-5 mr-2 text-indigo-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                </svg>
                Logo Perusahaan
              </h2>
              
              {logoPreview ? (
                <div className="relative group">
                  <img
                    src={logoPreview}
                    alt="Logo Preview"
                    className="w-full h-48 object-contain bg-gray-50 rounded-lg border-2 border-gray-200"
                  />
                  {!isReadOnly && (
                    <button
                      onClick={handleRemoveLogo}
                      className="absolute top-2 right-2 p-2 bg-red-500 text-white rounded-lg hover:bg-red-600 opacity-0 group-hover:opacity-100 transition-opacity"
                    >
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                      </svg>
                    </button>
                  )}
                </div>
              ) : (
                <div className={`flex flex-col items-center justify-center w-full h-48 border-2 border-gray-300 border-dashed rounded-lg ${!isReadOnly ? 'cursor-pointer bg-gray-50 hover:bg-gray-100' : 'bg-gray-100'} transition-colors`}>
                  {!isReadOnly ? (
                    <label className="flex flex-col items-center justify-center w-full h-full cursor-pointer">
                      <div className="flex flex-col items-center justify-center pt-5 pb-6">
                        <svg className="w-12 h-12 mb-3 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                        </svg>
                        <p className="mb-2 text-sm text-gray-600">
                          <span className="font-semibold">Klik untuk upload</span> atau drag & drop
                        </p>
                        <p className="text-xs text-gray-500">PNG, JPG, atau SVG (MAX. 2MB)</p>
                      </div>
                      <input
                        type="file"
                        className="hidden"
                        accept="image/*"
                        onChange={handleLogoChange}
                      />
                    </label>
                  ) : (
                    <div className="text-center">
                      <svg className="w-12 h-12 mb-3 text-gray-300 mx-auto" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                      </svg>
                      <p className="text-sm text-gray-500">Belum ada logo</p>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Color Settings */}
            <div className="bg-white rounded-lg shadow-sm p-6">
              <h2 className="text-lg font-semibold text-gray-900 mb-4 flex items-center">
                <svg className="w-5 h-5 mr-2 text-indigo-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21a4 4 0 01-4-4V5a2 2 0 012-2h4a2 2 0 012 2v12a4 4 0 01-4 4zm0 0h12a2 2 0 002-2v-4a2 2 0 00-2-2h-2.343M11 7.343l1.657-1.657a2 2 0 012.828 0l2.829 2.829a2 2 0 010 2.828l-8.486 8.485M7 17h.01" />
                </svg>
                Palet Warna
              </h2>
              
              <div className="space-y-4">
                {/* Primary Color */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Warna Utama
                  </label>
                  <div className="flex items-center gap-3">
                    <input
                      type="color"
                      value={themeData.primary_color}
                      onChange={(e) => handleChange('primary_color', e.target.value)}
                      disabled={isReadOnly}
                      className={`h-12 w-20 rounded-lg border border-gray-300 ${isReadOnly ? 'cursor-not-allowed opacity-60' : 'cursor-pointer'}`}
                    />
                    <input
                      type="text"
                      value={themeData.primary_color}
                      onChange={(e) => handleChange('primary_color', e.target.value)}
                      disabled={isReadOnly}
                      className="flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent disabled:bg-gray-100 disabled:cursor-not-allowed"
                      placeholder="#4f46e5"
                    />
                  </div>
                  <p className="mt-1 text-xs text-gray-500">Digunakan untuk tombol dan elemen interaktif</p>
                </div>

                {/* Background Color */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Warna Background
                  </label>
                  <div className="flex items-center gap-3">
                    <input
                      type="color"
                      value={themeData.background_color}
                      onChange={(e) => handleChange('background_color', e.target.value)}
                      disabled={isReadOnly}
                      className={`h-12 w-20 rounded-lg border border-gray-300 ${isReadOnly ? 'cursor-not-allowed opacity-60' : 'cursor-pointer'}`}
                    />
                    <input
                      type="text"
                      value={themeData.background_color}
                      onChange={(e) => handleChange('background_color', e.target.value)}
                      disabled={isReadOnly}
                      className="flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent disabled:bg-gray-100 disabled:cursor-not-allowed"
                      placeholder="#ffffff"
                    />
                  </div>
                  <p className="mt-1 text-xs text-gray-500">Warna latar belakang halaman survey</p>
                </div>

                {/* Text Color */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Warna Teks
                  </label>
                  <div className="flex items-center gap-3">
                    <input
                      type="color"
                      value={themeData.text_color}
                      onChange={(e) => handleChange('text_color', e.target.value)}
                      disabled={isReadOnly}
                      className={`h-12 w-20 rounded-lg border border-gray-300 ${isReadOnly ? 'cursor-not-allowed opacity-60' : 'cursor-pointer'}`}
                    />
                    <input
                      type="text"
                      value={themeData.text_color}
                      onChange={(e) => handleChange('text_color', e.target.value)}
                      disabled={isReadOnly}
                      className="flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent disabled:bg-gray-100 disabled:cursor-not-allowed"
                      placeholder="#000000"
                    />
                  </div>
                  <p className="mt-1 text-xs text-gray-500">Warna teks utama</p>
                </div>
              </div>
            </div>

            {/* Font Settings */}
            <div className="bg-white rounded-lg shadow-sm p-6">
              <h2 className="text-lg font-semibold text-gray-900 mb-4 flex items-center">
                <svg className="w-5 h-5 mr-2 text-indigo-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
                Font
              </h2>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Font Family
                </label>
                <select
                  value={themeData.font_family}
                  onChange={(e) => handleChange('font_family', e.target.value)}
                  disabled={isReadOnly}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent disabled:bg-gray-100 disabled:cursor-not-allowed"
                  style={{ fontFamily: themeData.font_family }}
                >
                  {fontOptions.map(font => (
                    <option key={font} value={font} style={{ fontFamily: font }}>
                      {font}
                    </option>
                  ))}
                </select>
                <p className="mt-1 text-xs text-gray-500">Pilih font untuk seluruh teks survey</p>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex gap-3">
              <button
                onClick={() => navigate(`/surveys/${id}`)}
                className="flex-1 px-4 py-3 border border-gray-300 rounded-lg text-gray-700 font-medium hover:bg-gray-50 transition-colors"
              >
                {isReadOnly ? 'Kembali' : 'Batal'}
              </button>
              {!isReadOnly && (
                <button
                  onClick={handleSave}
                  disabled={saving}
                  className="flex-1 px-4 py-3 bg-indigo-600 text-white rounded-lg font-medium hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  {saving ? (
                    <span className="flex items-center justify-center">
                      <svg className="animate-spin -ml-1 mr-2 h-5 w-5 text-white" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                      </svg>
                      Menyimpan...
                    </span>
                  ) : (
                    'Simpan Tema'
                  )}
                </button>
              )}
            </div>
          </div>

          {/* Preview Panel */}
          {showPreview && (
            <div className="lg:sticky lg:top-8 h-fit">
              <div className="bg-white rounded-lg shadow-sm p-6">
                <h2 className="text-lg font-semibold text-gray-900 mb-4">📱 Preview</h2>
                
                <div
                  className="border-2 border-gray-200 rounded-lg overflow-hidden"
                  style={{
                    backgroundColor: themeData.background_color,
                    fontFamily: themeData.font_family
                  }}
                >
                  <div className="p-8 space-y-6">
                    {/* Logo */}
                    {logoPreview && (
                      <div className="flex justify-center mb-6">
                        <img
                          src={logoPreview}
                          alt="Logo"
                          className="h-16 object-contain"
                        />
                      </div>
                    )}

                    {/* Survey Header */}
                    <div className="text-center mb-8">
                      <h1
                        className="text-3xl font-bold mb-2"
                        style={{ color: themeData.text_color }}
                      >
                        {survey?.title}
                      </h1>
                      {survey?.description && (
                        <p
                          className="text-lg opacity-75"
                          style={{ color: themeData.text_color }}
                        >
                          {survey.description}
                        </p>
                      )}
                    </div>

                    {/* Sample Questions */}
                    {survey?.questions && survey.questions.slice(0, 2).map((q, index) => (
                      <div key={q.id} className="bg-white bg-opacity-50 rounded-lg p-4">
                        <div className="flex items-start gap-3 mb-3">
                          <span
                            className="w-8 h-8 rounded-full flex items-center justify-center text-white font-bold text-sm flex-shrink-0"
                            style={{ backgroundColor: themeData.primary_color }}
                          >
                            {index + 1}
                          </span>
                          <p
                            className="font-medium flex-1"
                            style={{ color: themeData.text_color }}
                          >
                            {q.question_text}
                          </p>
                        </div>

                        {/* Rating */}
                        {q.question_type === 'rating' && (
                          <div className="flex justify-center gap-2 ml-11">
                            {[1, 2, 3, 4, 5].map(r => (
                              <button
                                key={r}
                                className="w-10 h-10 rounded-lg font-bold text-white transition-all hover:scale-105"
                                style={{ backgroundColor: themeData.primary_color }}
                              >
                                {r}
                              </button>
                            ))}
                          </div>
                        )}

                        {/* Multiple Choice */}
                        {q.question_type === 'multiple_choice' && q.options && (
                          <div className="space-y-2 ml-11">
                            {q.options.slice(0, 3).map((opt) => (
                              <label
                                key={opt.id}
                                className="flex items-center p-3 border-2 rounded-lg cursor-pointer hover:bg-white hover:bg-opacity-70 transition-colors"
                                style={{ 
                                  borderColor: themeData.primary_color + '40',
                                  color: themeData.text_color
                                }}
                              >
                                <input
                                  type="radio"
                                  name={`preview-${q.id}`}
                                  className="w-4 h-4 mr-3"
                                  style={{ accentColor: themeData.primary_color }}
                                />
                                {opt.option_text}
                              </label>
                            ))}
                          </div>
                        )}

                        {/* Long Text */}
                        {q.question_type === 'long_text' && (
                          <textarea
                            className="w-full ml-11 px-4 py-3 border-2 rounded-lg resize-none"
                            rows="3"
                            placeholder="Ketik jawaban Anda di sini..."
                            style={{ 
                              borderColor: themeData.primary_color + '40',
                              color: themeData.text_color
                            }}
                          />
                        )}
                      </div>
                    ))}

                    {/* Submit Button */}
                    <button
                      className="w-full py-3 rounded-lg font-semibold text-white transition-all hover:opacity-90"
                      style={{ backgroundColor: themeData.primary_color }}
                    >
                      Kirim Jawaban
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
};

export default SurveyThemeEditor;