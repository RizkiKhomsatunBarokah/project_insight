import { useState, useEffect, useMemo, useCallback } from 'react'; // ✅ Tambahkan useCallback
import { useParams, useNavigate } from 'react-router-dom';
import { surveyResponseAPI } from '../services/api';
import api from '../services/api';
import Swal from 'sweetalert2';

const PublicSurvey = () => {
  const { token, surveyId } = useParams();
  const navigate = useNavigate();
  const [survey, setSurvey] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [formData, setFormData] = useState({});
  const [isPublicSurvey, setIsPublicSurvey] = useState(false);
  const [themeLoading, setThemeLoading] = useState(true);
  
  const [theme, setTheme] = useState({
    primary_color: '#4039c0',
    background_color: '#8fa3ff',
    text_color: '#000000',
    logo: null,
    font_family: 'Inter'
  });

  // ✅ Helper: Fetch survey theme (menggunakan useCallback)
  const fetchSurveyTheme = useCallback(async (surveyIdParam) => {
    setThemeLoading(true);
    try {
      console.log (surveyIdParam);
      const themeRes = await api.get(`/api/surveys/surveys/${surveyIdParam}/theme/`);
      setTheme({
        primary_color: themeRes.data.primary_color || '#4039c0',
        background_color: themeRes.data.background_color || '#8fa3ff',
        text_color: themeRes.data.text_color || '#000000',
        logo: themeRes.data.logo || null,
        font_family: themeRes.data.font_family || 'Inter'
      });
    } catch (error) {
      console.log('⚠️ Theme tidak ditemukan, menggunakan default');
      console.log (error);

      setTheme({
        primary_color: '#4f46e5',
        background_color: '#ffffff',
        text_color: '#000000',
        logo: null,
        font_family: 'Inter'
      });
    } finally {
      setThemeLoading(false);
    }
  }, []); // Tidak ada dependency karena hanya menggunakan parameter

  // ✅ Helper: Initialize form data (menggunakan useCallback)
  const initializeFormData = useCallback((questions) => {
    const initialData = {};
    questions.forEach(q => {
      initialData[q.id] = {
        answer_value: '',
        selected_options: []
      };
    });
    setFormData(initialData);
  }, []);

  // ✅ Function untuk PRIVATE survey (dengan useCallback)
  const fetchPrivateSurvey = useCallback(async () => {
    try {
      console.log('📥 Fetching private survey...');
      console.log('🎫 Token:', token);
      
      // 🌐 Fetch survey dari server (TIDAK pakai cache)
      const response = await surveyResponseAPI.accessByToken(token);
      console.log('✅ Survey fetched successfully');
      
      // Set survey data
      setIsPublicSurvey(false);
      const sortedData = {
        ...response.data,
        questions: (response.data.questions || []).sort((a, b) => a.order - b.order)
      };
      setSurvey(sortedData);
      
      // 🎨 Fetch theme dari server
      await fetchSurveyTheme(response.data.id);
      
      // Initialize form data
      initializeFormData(sortedData.questions);
      
    } catch (error) {
      console.error('❌ Error fetching private survey:', error);
      
      if (error.response?.status === 403) {
        console.log('🔄 Redirecting to verification page...');
        navigate(`/respond/${token}`);
      } else {
        Swal.fire({
          title: 'Error!',
          text: error.response?.data?.detail || 'Tidak dapat memuat survey.',
          icon: 'error',
          confirmButtonText: 'Tutup'
        });
      }
    } finally {
      setLoading(false);
    }
  }, [token, navigate, fetchSurveyTheme, initializeFormData]);

  // ✅ Function untuk PUBLIC survey (dengan useCallback)
  const fetchPublicSurvey = useCallback(async () => {
    try {
      const response = await surveyResponseAPI.accessPublic(surveyId);
      setIsPublicSurvey(true);
      
      const surveyData = {
        ...response.data,
        questions: (response.data.questions || []).sort((a, b) => a.order - b.order)
      };
      
      setSurvey(surveyData);
      await fetchSurveyTheme(surveyId);
      initializeFormData(surveyData.questions);
    } catch (error) {
      console.error('Error fetching public survey:', error);
      Swal.fire({
        title: 'Error!',
        text: error.response?.data?.detail || 'Tidak dapat memuat survey.',
        icon: 'error',
        confirmButtonText: 'Tutup'
      });
    } finally {
      setLoading(false);
    }
  }, [surveyId, fetchSurveyTheme, initializeFormData]); // ✅ Tambahkan dependencies

  // ✅ useEffect dengan dependencies yang benar
  useEffect(() => {
    if (token) {
      const verifiedEmail = sessionStorage.getItem('verified_email');
      const storedToken = sessionStorage.getItem('survey_token');
      
      if (!verifiedEmail || storedToken !== token) {
        navigate(`/respond/${token}`);
        return;
      }
      
      fetchPrivateSurvey();
    } else if (surveyId) {
      fetchPublicSurvey();
    }
  }, [token, surveyId, navigate, fetchPrivateSurvey, fetchPublicSurvey]); // ✅ Dependencies lengkap

  // ✅ Function to check if question should be displayed (dengan useCallback)
  const shouldDisplayQuestion = useCallback((question) => {
    if (!question.has_condition || !question.condition_question) {
      return true;
    }

    const conditionQuestionId = question.condition_question;
    const userAnswer = formData[conditionQuestionId];

    if (!userAnswer) {
      return false;
    }

    const conditionValue = question.condition_value;
    const operator = question.condition_operator;

    let actualAnswer = null;
    
    if (userAnswer.selected_options && userAnswer.selected_options.length > 0) {
      const conditionQuestion = survey?.questions?.find(q => q.id === conditionQuestionId); // ✅ Tambahkan optional chaining
      if (conditionQuestion && conditionQuestion.options) {
        const selectedOption = conditionQuestion.options.find(opt => opt.id === userAnswer.selected_options[0]);
        actualAnswer = selectedOption ? selectedOption.option_text : null;
      }
    } 
    else if (userAnswer.answer_value) {
      actualAnswer = userAnswer.answer_value;
    }

    if (actualAnswer === null || actualAnswer === '' || actualAnswer === undefined) {
      return false;
    }

    if (operator === 'equals') {
      if (Array.isArray(conditionValue)) {
        return conditionValue.includes(actualAnswer);
      }
      return String(actualAnswer).toLowerCase() === String(conditionValue).toLowerCase();
    } 
    else if (operator === 'not_equals') {
      if (Array.isArray(conditionValue)) {
        return !conditionValue.includes(actualAnswer);
      }
      return String(actualAnswer).toLowerCase() !== String(conditionValue).toLowerCase();
    } 
    else if (operator === 'contains') {
      return String(actualAnswer).toLowerCase().includes(String(conditionValue).toLowerCase());
    }

    return false;
  }, [formData, survey]); // ✅ Dependencies: formData dan survey

  // ✅ Get visible questions dengan dependencies yang benar
  const visibleQuestions = useMemo(() => {
    if (!survey || !survey.questions) return [];
    
    const sortedQuestions = [...survey.questions].sort((a, b) => a.order - b.order);
    const visible = sortedQuestions.filter(q => shouldDisplayQuestion(q));
    
    return visible;
  }, [survey, shouldDisplayQuestion]); // ✅ Tambahkan shouldDisplayQuestion

  const handleAnswerChange = (questionId, value) => {
    setFormData(prev => ({
      ...prev,
      [questionId]: {
        ...prev[questionId],
        answer_value: value,
        selected_options: []
      }
    }));
  };

  const handleMultipleChoiceSelect = (questionId, optionId) => {
    setFormData(prev => ({
      ...prev,
      [questionId]: {
        answer_value: '',
        selected_options: [optionId]
      }
    }));
  };

  const handleCheckboxSelect = (questionId, optionId) => {
    setFormData(prev => {
      const current = prev[questionId].selected_options;
      const updated = current.includes(optionId)
        ? current.filter(id => id !== optionId)
        : [...current, optionId];
      return {
        ...prev,
        [questionId]: { 
          answer_value: '',
          selected_options: updated 
        }
      };
    });
  };

  const validateForm = () => {
    const missing = visibleQuestions.filter(q => {
      const ans = formData[q.id];
      if (!ans) return true;
      
      if (q.question_type === 'multiple_choice' || q.question_type === 'checkbox') {
        return ans.selected_options.length === 0;
      }
      
      return !ans.answer_value || ans.answer_value.trim() === '';
    });

    if (missing.length > 0) {
      Swal.fire({
        title: 'Belum Lengkap!',
        text: `Masih ada ${missing.length} pertanyaan yang belum dijawab.`,
        icon: 'warning',
        confirmButtonText: 'Periksa Lagi'
      });
      return false;
    }
    return true;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validateForm()) return;

    setSubmitting(true);
    try {
      const answers = visibleQuestions.map(q => ({
        question: q.id,
        answer_value: formData[q.id].answer_value || '',
        selected_options: formData[q.id].selected_options || []
      }));

      if (token) {
        const verifiedEmail = sessionStorage.getItem('verified_email');
        await surveyResponseAPI.submitByToken(token, { answers, email: verifiedEmail });
      } else if (surveyId) {
        await surveyResponseAPI.submitPublic({ survey_id: surveyId, answers });
      }

      if (token) {
        sessionStorage.removeItem('verified_email');
        sessionStorage.removeItem('survey_token');
        sessionStorage.removeItem('survey_data');
      }

      await Swal.fire({
        title: 'Berhasil!',
        text: 'Jawaban Anda telah tersimpan.',
        icon: 'success',
        confirmButtonText: 'OK'
      });
      navigate('/thank-you');
    } catch (error) {
      console.error('Error submitting survey:', error);
      if (error.response?.status === 400 && error.response?.data?.detail?.includes('sudah pernah mengisi')) {
        await Swal.fire({
          title: 'Sudah Pernah Mengisi',
          text: error.response.data.detail,
          icon: 'info',
          confirmButtonText: 'OK'
        });
        navigate('/thank-you');
      } else {
        Swal.fire({
          title: 'Gagal!',
          text: error.response?.data?.detail || 'Terjadi kesalahan. Silakan coba lagi.',
          icon: 'error',
          confirmButtonText: 'OK'
        });
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (loading || themeLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen" style={{ backgroundColor: theme.background_color, fontFamily: theme.font_family }}>
        <div className="text-center">
          <div className="animate-spin rounded-full h-16 w-16 border-4 border-t-transparent mx-auto"
            style={{ borderColor: theme.primary_color + '40', borderTopColor: theme.primary_color }}></div>
          <p className="mt-6 text-lg font-medium" style={{ color: theme.text_color }}>Memuat survey...</p>
        </div>
      </div>
    );
  }

  if (!survey) {
    return (
      <div className="flex items-center justify-center min-h-screen" style={{ backgroundColor: theme.background_color, fontFamily: theme.font_family }}>
        <div className="text-center bg-white bg-opacity-50 rounded-2xl p-12 max-w-md mx-4">
          <h2 className="text-2xl font-bold mb-3" style={{ color: theme.text_color }}>Survey Tidak Ditemukan</h2>
          <p style={{ color: theme.text_color, opacity: 0.7 }}>Link survey mungkin sudah tidak valid.</p>
        </div>
      </div>
    );
  }

  return (
    <>
      <style>{`
        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(-10px); }
          to { opacity: 1; transform: translateY(0); }
        }
      `}</style>
      
      <div className="min-h-screen py-12 px-4" style={{ backgroundColor: theme.background_color, fontFamily: theme.font_family }}>
        <div className="max-w-3xl mx-auto space-y-8">
          
          {/* HEADER */}
          <div className="text-center mb-8">
            {theme.logo && (
              <div className="flex justify-center mb-6">
                <img src={theme.logo} alt="Company Logo" className="h-16 object-contain" />
              </div>
            )}

            <div className="inline-block px-4 py-1.5 rounded-full text-sm font-semibold mb-4"
              style={{ backgroundColor: theme.primary_color + '20', color: theme.primary_color }}>
              📋 {isPublicSurvey ? 'Survey Public' : 'Survey Private'}
            </div>

            <h1 className="text-3xl font-bold mb-2" style={{ color: theme.text_color }}>
              {survey.title}
            </h1>

            {survey.description && (
              <p className="text-lg opacity-75" style={{ color: theme.text_color }}>
                {survey.description}
              </p>
            )}

            <div className="mt-6 text-sm opacity-60" style={{ color: theme.text_color }}>
              📝 {visibleQuestions.length} Pertanyaan
            </div>
          </div>

          {/* FORM QUESTIONS */}
          <form onSubmit={handleSubmit} className="space-y-6">
            {visibleQuestions.map((q, index) => (
              <div 
                key={q.id} 
                className="bg-white bg-opacity-50 rounded-lg p-4"
                style={{ animation: 'fadeIn 0.3s ease-in' }}
              >
                <div className="flex items-start gap-3 mb-3">
                  <span
                    className="w-8 h-8 rounded-full flex items-center justify-center text-white font-bold text-sm flex-shrink-0"
                    style={{ backgroundColor: theme.primary_color }}>
                    {index + 1}
                  </span>
                  <p className="font-medium flex-1" style={{ color: theme.text_color }}>
                    {q.question_text}
                  </p>
                </div>

                <div className="ml-11">
                  {/* Short Text */}
                  {q.question_type === 'short_text' && (
                    <input
                      type="text"
                      value={formData[q.id]?.answer_value || ''}
                      onChange={(e) => handleAnswerChange(q.id, e.target.value)}
                      placeholder="Ketik jawaban Anda"
                      className="w-full px-4 py-3 border-2 rounded-lg focus:outline-none"
                      style={{ borderColor: theme.primary_color + '40', color: theme.text_color }}
                    />
                  )}

                  {/* Long Text */}
                  {q.question_type === 'long_text' && (
                    <textarea
                      value={formData[q.id]?.answer_value || ''}
                      onChange={(e) => handleAnswerChange(q.id, e.target.value)}
                      placeholder="Ketik jawaban Anda di sini..."
                      rows="3"
                      className="w-full px-4 py-3 border-2 rounded-lg resize-none focus:outline-none"
                      style={{ borderColor: theme.primary_color + '40', color: theme.text_color }}
                    />
                  )}

                  {/* Multiple Choice */}
                  {q.question_type === 'multiple_choice' && (
                    <div className="space-y-2">
                      {q.options?.map(opt => (
                        <label 
                          key={opt.id} 
                          className="flex items-center p-3 border-2 rounded-lg cursor-pointer hover:bg-white hover:bg-opacity-70 transition-colors"
                          style={{
                            borderColor: formData[q.id]?.selected_options.includes(opt.id) ? theme.primary_color : theme.primary_color + '40',
                            backgroundColor: formData[q.id]?.selected_options.includes(opt.id) ? 'rgba(255,255,255,0.7)' : 'transparent'
                          }}>
                          <input
                            type="radio"
                            checked={formData[q.id]?.selected_options.includes(opt.id)}
                            onChange={() => handleMultipleChoiceSelect(q.id, opt.id)}
                            className="w-4 h-4 mr-3"
                            style={{ accentColor: theme.primary_color }}
                          />
                          {opt.option_text}
                        </label>
                      ))}
                    </div>
                  )}

                  {/* Checkbox */}
                  {q.question_type === 'checkbox' && (
                    <div className="space-y-2">
                      {q.options?.map(opt => (
                        <label 
                          key={opt.id} 
                          className="flex items-center p-3 border-2 rounded-lg cursor-pointer hover:bg-white hover:bg-opacity-70 transition-colors"
                          style={{
                            borderColor: formData[q.id]?.selected_options.includes(opt.id) ? theme.primary_color : theme.primary_color + '40'
                          }}>
                          <input
                            type="checkbox"
                            checked={formData[q.id]?.selected_options.includes(opt.id)}
                            onChange={() => handleCheckboxSelect(q.id, opt.id)}
                            className="w-4 h-4 rounded mr-3"
                            style={{ accentColor: theme.primary_color }}
                          />
                          {opt.option_text}
                        </label>
                      ))}
                    </div>
                  )}

                  {/* Rating */}
                  {q.question_type === 'rating' && (
                    <div className="flex justify-center gap-2">
                      {[1, 2, 3, 4, 5].map(r => (
                        <button
                          key={r}
                          type="button"
                          onClick={() => handleAnswerChange(q.id, r.toString())}
                          className="w-10 h-10 rounded-lg font-bold transition-all"
                          style={{
                            backgroundColor: formData[q.id]?.answer_value === r.toString() ? theme.primary_color : theme.primary_color + '20',
                            color: formData[q.id]?.answer_value === r.toString() ? '#ffffff' : theme.text_color
                          }}>
                          {r}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))}

            {/* Submit Button */}
            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 rounded-lg font-semibold text-white transition-all hover:opacity-90"
              style={{ backgroundColor: theme.primary_color }}>
              {submitting ? 'Mengirim...' : 'Kirim Jawaban'}
            </button>
          </form>
        </div>
      </div>
    </>
  );
};

export default PublicSurvey;