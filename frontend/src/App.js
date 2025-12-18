import React from "react";
import { BrowserRouter as Router, Routes, Route, Navigate } from "react-router-dom";

// Import halaman
import ProtectedRoute from "./components/Protectedroute";
import ForbiddenPage from "./pages/ForbiddenPage";
import LoginPage from "./pages/login_page";
import RegisterPage from "./pages/register_page"; 
import ForgotPasswordPage from "./pages/user_forgot_password_page";
import ResetPasswordPage from "./pages/user_reset_password_page";
import DashboardHome from "./pages/dashboard_home_page";
import UserProfile from "./pages/user_profile_page";
import EditProfile from "./pages/user_profile_edit_page";
import TeamPage from "./pages/team_page";
import TeamDetailPage from "./pages/team_detail_page";
import CreateTeamPage from "./pages/team_create_page";
import EditTeamPage from "./pages/team_edit_page";
import SurveyTeamSelection from "./pages/survey_selection";
import SurveyList from "./pages/survey_team_list";
import CreateSurveyPage from "./pages/survey_create_page";
import EditSurveyPage from "./pages/survey_edit_page";
import SurveyDetailPage from "./pages/survey_detail_page";
import AddQuestionPage from "./pages/question_create_page";
import EditQuestionPage from "./pages/question_edit_page";
import RespondentTeamSelection from "./pages/respondent_selection_team";
import RespondentList from "./pages/respondent_list_team";
import DistributionTeamSelection from "./pages/distributions_selection_team";
import DistributionList from "./pages/distributions_list_page";
import DistributionCreate from "./pages/distributions_create_page";
import DistributionEdit from "./pages/distributions_edit_page";
import DistributionDetail from "./pages/distribution_detail";
import ResponseTeamSelection from "./pages/response_selection_tim";
import ResponseSurveyList from "./pages/response_survey_list";
import ResponseSurvey from "./pages/response_survey";
import PublicSurvey from "./pages/survey_public";
import ThankYouPage from "./pages/survey_submit_thanks";
import WebhookTeamSelection from "./pages/webhook_team_selection";
import WebhookList from "./pages/webhook_list";
import WebhookForm from "./pages/webhook_form";
import SubscriptionPage from "./pages/subscription_tim";
import SubscriptionDetailPage from "./pages/subscription_detail";
import SubscriptionUpgradePage from "./pages/subscription_upgrade";
import APIKeyTeamSelection from "./pages/api_key_team_selection";
import APIKeysList from "./pages/api_key_list";
import PaymentSuccessPage from "./pages/subscription_payment_success";
import PaymentFailedPage from "./pages/subscription_payment_failed";
import SurveyThemeEditor from "./pages/survey_theme";
import TransactionHistoryPage from "./pages/subscription_transaction_history";
import TransactionDetailPage from "./pages/subscription_transaction_detail";
import SurveyAnalytics from "./pages/response_analytics";
import Documentation from "./pages/documentation_page";
import SurveyVerification from "./pages/survey_verification";


function App() {
  return (
    <Router>
      <Routes>
        {/* Public Routes */}
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password/:token" element={<ResetPasswordPage />} />
        <Route path="/survey/:token/form" element={<PublicSurvey/>} />
        <Route path="/respond/public/:surveyId" element={<PublicSurvey/>} />
        <Route path="/thank-you" element={<ThankYouPage/>} />
        <Route path="/respond/:token" element={<SurveyVerification />} />
        
        {/* Protected Routes - General */}
        <Route path="/dashboard" element={<ProtectedRoute><DashboardHome /></ProtectedRoute>} />
        <Route path="/profile" element={<ProtectedRoute><UserProfile /></ProtectedRoute>} />
        <Route path="/profile/edit" element={<ProtectedRoute><EditProfile /></ProtectedRoute>} />
        <Route path="/teams" element={<ProtectedRoute><TeamPage /></ProtectedRoute>} />
        <Route path="/teams/create" element={<ProtectedRoute><CreateTeamPage /></ProtectedRoute>} />
        <Route path="/teams/:id/edit" element={<ProtectedRoute><EditTeamPage /></ProtectedRoute>} />
        <Route path="/teams/:id" element={<ProtectedRoute><TeamDetailPage /></ProtectedRoute>} />
        <Route path="/subscription" element={<ProtectedRoute><SubscriptionPage/></ProtectedRoute>} />
        <Route path="/subscription/:teamId/detail" element={<ProtectedRoute><SubscriptionDetailPage/></ProtectedRoute>} />
        <Route path="/subscription/:teamId/upgrade" element={<ProtectedRoute><SubscriptionUpgradePage/></ProtectedRoute>} />
        <Route path="/subscription/:teamId/payment/success" element={<ProtectedRoute><PaymentSuccessPage/></ProtectedRoute>} />
        <Route path="/subscription/:teamId/payment/failed" element={<ProtectedRoute><PaymentFailedPage/></ProtectedRoute>} />
        <Route path="/subscription/:teamId/transactions" element={<ProtectedRoute><TransactionHistoryPage/></ProtectedRoute>} />
        <Route path="/subscription/:teamId/transactions/:transactionId" element={<ProtectedRoute><TransactionDetailPage/></ProtectedRoute>} />
        <Route path="/documentation" element={<ProtectedRoute><Documentation/></ProtectedRoute>}/>

        <Route path="/webhooks" element={<ProtectedRoute allowedRoles={["owner", "manager", "integrator"]}><WebhookTeamSelection/></ProtectedRoute>}/>
        <Route path="/webhooks/list" element={<ProtectedRoute allowedRoles={["owner", "manager", "integrator"]}><WebhookList/></ProtectedRoute>}/>
        <Route path="/webhooks/create" element={<ProtectedRoute allowedRoles={["owner", "manager", "integrator"]}><WebhookForm/></ProtectedRoute>}/>
        <Route path="/webhooks/:id/edit" element={<ProtectedRoute allowedRoles={["owner", "manager", "integrator"]}><WebhookForm/></ProtectedRoute>}/>
        <Route path="/api-keys" element={<ProtectedRoute allowedRoles={["owner", "manager", "integrator"]}><APIKeyTeamSelection/></ProtectedRoute>}/>
        <Route path="/api-keys/list" element={<ProtectedRoute allowedRoles={["owner", "manager", "integrator"]}><APIKeysList/></ProtectedRoute>}/>
        
        {/* Protected Routes - (Owner & Manager only) */}
        <Route path="/surveys" element={<ProtectedRoute allowedRoles={["owner", "manager"]}><SurveyTeamSelection /></ProtectedRoute>}/>
        <Route path="/surveys/list" element={<ProtectedRoute allowedRoles={["owner", "manager"]}><SurveyList /></ProtectedRoute>}/>
        <Route path="/surveys/:id" element={<ProtectedRoute allowedRoles={["owner", "manager"]}><SurveyDetailPage/></ProtectedRoute>}/>
        <Route path="/respondents" element={<ProtectedRoute allowedRoles={["owner", "manager"]}><RespondentTeamSelection /></ProtectedRoute>}/>
        <Route path="/respondents/list" element={<ProtectedRoute allowedRoles={["owner", "manager"]}><RespondentList/></ProtectedRoute>}/>
        <Route path="/distributions" element={<ProtectedRoute allowedRoles={["owner", "manager"]}><DistributionTeamSelection/></ProtectedRoute>}/>
        <Route path="/distributions/list" element={<ProtectedRoute allowedRoles={["owner", "manager"]}><DistributionList/></ProtectedRoute>}/>
        <Route path="/distributions/:id" element={<ProtectedRoute allowedRoles={["owner", "manager"]}><DistributionDetail/></ProtectedRoute>}/>
        <Route path="/responses" element={<ProtectedRoute allowedRoles={["owner", "manager"]}><ResponseTeamSelection/></ProtectedRoute>}/>
        <Route path="/responses/surveys" element={<ProtectedRoute allowedRoles={["owner", "manager"]}><ResponseSurveyList/></ProtectedRoute>}/>
        <Route path="/responses/survey/:surveyId" element={<ProtectedRoute allowedRoles={["owner", "manager"]}><ResponseSurvey/></ProtectedRoute>}/>
        <Route path="/responses/analytics/:surveyId" element={<ProtectedRoute allowedRoles={["owner", "manager"]}><SurveyAnalytics/></ProtectedRoute>}/>

        {/* Protected Routes - question (Manager only) */}
        <Route path="/surveys/:id/theme" element={<ProtectedRoute allowedRoles={["manager"]}><SurveyThemeEditor/></ProtectedRoute>}/>
        <Route path="/surveys/create" element={<ProtectedRoute allowedRoles={["manager"]}><CreateSurveyPage /></ProtectedRoute>}/>
        <Route path="/surveys/:id/edit" element={<ProtectedRoute allowedRoles={["manager"]}><EditSurveyPage/></ProtectedRoute>}/>
        <Route path="/surveys/:surveyId/add-question" element={<ProtectedRoute allowedRoles={["manager"]}><AddQuestionPage /></ProtectedRoute>} />
        <Route path="/surveys/:surveyId/questions/:questionId/edit" element={<ProtectedRoute allowedRoles={["manager"]}><EditQuestionPage /></ProtectedRoute>} />
        <Route path="/distributions/create" element={<ProtectedRoute allowedRoles={["manager"]}><DistributionCreate/></ProtectedRoute>}/>
        <Route path="/distributions/:id/edit" element={<ProtectedRoute allowedRoles={["manager"]}><DistributionEdit/></ProtectedRoute>}/>

        {/* Forbidden Page */}
        <Route path="/forbidden" element={<ForbiddenPage />} />
        
        {/* Default Route */}
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        
        {/* 404 (halaman tidak ada) - Redirect to login */}
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    </Router>
  );
}

export default App;