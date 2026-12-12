import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_URL?.replace(/\/+$/, '') || '';

const api = axios.create({
  baseURL: `${API_BASE_URL}/api/`,
  withCredentials: true,
  withXSRFToken: true,
  xsrfCookieName: 'csrftoken',
  xsrfHeaderName: 'X-CSRFToken',
  headers: {
    Accept: 'application/json',
  },
});

// Automatically obtain and send the CSRF token before changing data.
api.interceptors.request.use(async (config) => {
  const method = config.method?.toLowerCase();

  if (['post', 'put', 'patch', 'delete'].includes(method)) {
    const csrfResponse = await api.get('csrf/');
    const csrfToken = csrfResponse.data?.csrfToken;

    if (csrfToken) {
      config.headers['X-CSRFToken'] = csrfToken;
    }
  }

  return config;
});
export async function loginUser(username, password) {
  const response = await api.post('login/', {
    username,
    password,
  });

  return response.data;
}

export async function registerUser(registrationData) {
  const response = await api.post('register/', registrationData);
  return response.data;
}

// Logout
export async function logoutUser() {
  const response = await api.post('logout/');
  return response.data;
}

// Check logged-in user
export async function getCurrentUser() {
  const response = await api.get('user/');
  return response.data;
}

export async function getMyProfile() {
  const response = await api.get('profile/');
  return response.data;
}

export async function updateMyProfile(profileData) {
  const response = await api.patch('profile/', profileData);
  return response.data;
}

export async function getPublicEngineerProfile(username) {
  const response = await api.get(
    `engineers/${encodeURIComponent(username)}/`
  );
  return response.data;
}

export async function getCommunityEngineers(params, signal) {
  const response = await api.get('social/engineers/', { params, signal });
  return response.data;
}

export async function getCommunityFeed(page = 1, signal) {
  const response = await api.get('social/feed/', {
    params: { page },
    signal,
  });
  return response.data;
}

export async function getEngineeringGroups(params, signal) {
  const response = await api.get('social/groups/', { params, signal });
  return response.data;
}

export async function getEngineeringGroup(groupId, signal) {
  const response = await api.get(
    `social/groups/${encodeURIComponent(groupId)}/`,
    { signal }
  );
  return response.data;
}

export async function createEngineeringGroup(groupData) {
  const response = await api.post('social/groups/', groupData);
  return response.data;
}

export async function updateEngineeringGroup(groupId, groupData) {
  const response = await api.patch(
    `social/groups/${encodeURIComponent(groupId)}/`,
    groupData
  );
  return response.data;
}

export async function deleteEngineeringGroup(groupId) {
  const response = await api.delete(
    `social/groups/${encodeURIComponent(groupId)}/`
  );
  return response.data;
}

export async function joinEngineeringGroup(groupId) {
  const response = await api.post(
    `social/groups/${encodeURIComponent(groupId)}/join/`
  );
  return response.data;
}

export async function leaveEngineeringGroup(groupId) {
  const response = await api.post(
    `social/groups/${encodeURIComponent(groupId)}/leave/`
  );
  return response.data;
}

export async function inviteEngineeringGroupMember(groupId, username) {
  const response = await api.post(
    `social/groups/${encodeURIComponent(groupId)}/invite/`,
    { username }
  );
  return response.data;
}

export async function getEngineeringGroupMembers(groupId, page = 1, signal) {
  const response = await api.get(
    `social/groups/${encodeURIComponent(groupId)}/members/`,
    { params: { page }, signal }
  );
  return response.data;
}

export async function approveEngineeringGroupMember(groupId, membershipId) {
  const response = await api.post(
    `social/groups/${encodeURIComponent(groupId)}/members/${encodeURIComponent(membershipId)}/approve/`
  );
  return response.data;
}

export async function removeEngineeringGroupMember(groupId, membershipId) {
  const response = await api.delete(
    `social/groups/${encodeURIComponent(groupId)}/members/${encodeURIComponent(membershipId)}/remove/`
  );
  return response.data;
}

export async function setEngineeringGroupMemberRole(groupId, membershipId, role) {
  const response = await api.post(
    `social/groups/${encodeURIComponent(groupId)}/members/${encodeURIComponent(membershipId)}/role/`,
    { role }
  );
  return response.data;
}

export async function getEngineeringGroupDiscussions(groupId, page = 1, signal) {
  const response = await api.get(
    `social/groups/${encodeURIComponent(groupId)}/discussions/`,
    { params: { page }, signal }
  );
  return response.data;
}

export async function createEngineeringDiscussion(groupId, discussionData) {
  const response = await api.post('social/discussions/', {
    ...discussionData,
    group: groupId,
  });
  return response.data;
}

export async function updateEngineeringDiscussion(discussionId, discussionData) {
  const response = await api.patch(
    `social/discussions/${encodeURIComponent(discussionId)}/`,
    discussionData
  );
  return response.data;
}

export async function deleteEngineeringDiscussion(discussionId) {
  const response = await api.delete(
    `social/discussions/${encodeURIComponent(discussionId)}/`
  );
  return response.data;
}

export async function getEngineeringDiscussionReplies(discussionId, page = 1, signal) {
  const response = await api.get(
    `social/discussions/${encodeURIComponent(discussionId)}/replies/`,
    { params: { page }, signal }
  );
  return response.data;
}

export async function createEngineeringDiscussionReply(discussionId, body) {
  const response = await api.post(
    `social/discussions/${encodeURIComponent(discussionId)}/replies/`,
    { body }
  );
  return response.data;
}

export async function updateEngineeringDiscussionReply(replyId, body) {
  const response = await api.patch(
    `social/discussion-replies/${encodeURIComponent(replyId)}/`,
    { body }
  );
  return response.data;
}

export async function deleteEngineeringDiscussionReply(replyId) {
  const response = await api.delete(
    `social/discussion-replies/${encodeURIComponent(replyId)}/`
  );
  return response.data;
}

export async function reactToEngineeringDiscussion(discussionId) {
  const response = await api.post(
    `social/discussions/${encodeURIComponent(discussionId)}/react/`
  );
  return response.data;
}

export async function reactToEngineeringReply(replyId) {
  const response = await api.post(
    `social/discussion-replies/${encodeURIComponent(replyId)}/react/`
  );
  return response.data;
}

export async function reportEngineeringCommunityContent(reportData) {
  const response = await api.post('social/reports/', reportData);
  return response.data;
}

export async function getEngineeringTutorials(params, signal) {
  const response = await api.get('social/tutorials/', { params, signal });
  return response.data;
}

export async function getEngineeringTutorial(tutorialId, signal) {
  const response = await api.get(
    `social/tutorials/${encodeURIComponent(tutorialId)}/`,
    { signal }
  );
  return response.data;
}

export async function createEngineeringTutorial(tutorialData) {
  const response = await api.post('social/tutorials/', tutorialData);
  return response.data;
}

export async function updateEngineeringTutorial(tutorialId, tutorialData) {
  const response = await api.patch(
    `social/tutorials/${encodeURIComponent(tutorialId)}/`,
    tutorialData
  );
  return response.data;
}

export async function deleteEngineeringTutorial(tutorialId) {
  const response = await api.delete(
    `social/tutorials/${encodeURIComponent(tutorialId)}/`
  );
  return response.data;
}

export async function markEngineeringTutorialUseful(tutorialId) {
  const response = await api.post(
    `social/tutorials/${encodeURIComponent(tutorialId)}/useful/`
  );
  return response.data;
}

export async function getCommunityNotifications(page = 1, signal) {
  const response = await api.get('social/notifications/', {
    params: { page },
    signal,
  });
  return response.data;
}

export async function getCommunityUnreadCount(signal) {
  const response = await api.get('social/notifications/unread_count/', { signal });
  return response.data;
}

export async function markCommunityNotificationRead(notificationId) {
  const response = await api.post(
    `social/notifications/${encodeURIComponent(notificationId)}/read/`
  );
  return response.data;
}

export async function markAllCommunityNotificationsRead() {
  const response = await api.post('social/notifications/read-all/');
  return response.data;
}

export async function getPublicProjects(params, signal) {
  const response = await api.get('explore/projects/', { params, signal });
  return response.data;
}

export async function getPublicProject(projectId, signal) {
  const response = await api.get(
    `explore/projects/${encodeURIComponent(projectId)}/`,
    { signal }
  );
  return response.data;
}

export async function getQuestions(params, signal) {
  const response = await api.get('questions/', { params, signal });
  return response.data;
}

export async function getQuestion(questionId, signal) {
  const response = await api.get(
    `questions/${encodeURIComponent(questionId)}/`,
    { signal }
  );
  return response.data;
}

export async function createQuestion(questionData) {
  const response = await api.post('questions/', questionData);
  return response.data;
}

export async function updateQuestion(questionId, questionData) {
  const response = await api.patch(
    `questions/${encodeURIComponent(questionId)}/`,
    questionData
  );
  return response.data;
}

export async function deleteQuestion(questionId) {
  const response = await api.delete(
    `questions/${encodeURIComponent(questionId)}/`
  );
  return response.data;
}

export async function createAnswer(answerData) {
  const response = await api.post('answers/', answerData);
  return response.data;
}

export async function updateAnswer(answerId, answerData) {
  const response = await api.patch(
    `answers/${encodeURIComponent(answerId)}/`,
    answerData
  );
  return response.data;
}

export async function deleteAnswer(answerId) {
  const response = await api.delete(
    `answers/${encodeURIComponent(answerId)}/`
  );
  return response.data;
}

export async function acceptQuestionAnswer(questionId, answerId) {
  const response = await api.post(
    `questions/${encodeURIComponent(questionId)}/accept_answer/`,
    { answer_id: answerId }
  );
  return response.data;
}

export async function reportEngineeringContent(reportData) {
  const response = await api.post('reports/', reportData);
  return response.data;
}

export async function getChallenges(params, signal) {
  const response = await api.get('challenges/', { params, signal });
  return response.data;
}

export async function getFeaturedChallenges(signal) {
  const response = await api.get('challenges/featured/', { signal });
  return response.data;
}

export async function getChallenge(challengeId, signal) {
  const response = await api.get(
    `challenges/${encodeURIComponent(challengeId)}/`,
    { signal }
  );
  return response.data;
}

export async function participateInChallenge(challengeId) {
  const response = await api.post(
    `challenges/${encodeURIComponent(challengeId)}/participate/`
  );
  return response.data;
}

export async function getChallengeSubmissions(challengeId, params = {}, signal) {
  const response = await api.get(
    `challenges/${encodeURIComponent(challengeId)}/submissions/`,
    { params, signal }
  );
  return response.data;
}

export async function getChallengeSubmission(submissionId, signal) {
  const response = await api.get(
    `challenge-submissions/${encodeURIComponent(submissionId)}/`,
    { signal }
  );
  return response.data;
}

export async function createChallengeSubmission(submissionData) {
  const response = await api.post('challenge-submissions/', submissionData);
  return response.data;
}

export async function updateChallengeSubmission(submissionId, submissionData) {
  const response = await api.patch(
    `challenge-submissions/${encodeURIComponent(submissionId)}/`,
    submissionData
  );
  return response.data;
}

export async function withdrawChallengeSubmission(submissionId) {
  const response = await api.delete(
    `challenge-submissions/${encodeURIComponent(submissionId)}/`
  );
  return response.data;
}

export async function appreciateChallengeSubmission(submissionId) {
  const response = await api.post(
    `challenge-submissions/${encodeURIComponent(submissionId)}/appreciate/`
  );
  return response.data;
}

export async function getChallengeComments(challengeId, signal) {
  const response = await api.get(
    `challenges/${encodeURIComponent(challengeId)}/comments/`,
    { signal }
  );
  return response.data;
}

export async function createChallengeComment(challengeId, body) {
  const response = await api.post(
    `challenges/${encodeURIComponent(challengeId)}/comments/`,
    { body }
  );
  return response.data;
}

export async function getChallengeSubmissionComments(submissionId, signal) {
  const response = await api.get(
    `challenge-submissions/${encodeURIComponent(submissionId)}/comments/`,
    { signal }
  );
  return response.data;
}

export async function createChallengeSubmissionComment(submissionId, body) {
  const response = await api.post(
    `challenge-submissions/${encodeURIComponent(submissionId)}/comments/`,
    { body }
  );
  return response.data;
}

export async function updateChallengeComment(commentId, body) {
  const response = await api.patch(
    `challenge-comments/${encodeURIComponent(commentId)}/`,
    { body }
  );
  return response.data;
}

export async function deleteChallengeComment(commentId) {
  const response = await api.delete(
    `challenge-comments/${encodeURIComponent(commentId)}/`
  );
  return response.data;
}

export async function reportChallengeContent(reportData) {
  const response = await api.post('challenge-reports/', reportData);
  return response.data;
}

export async function getMyChallengeProjects(signal) {
  const response = await api.get('my-owned-projects/', { signal });
  return response.data;
}

export async function uploadChallengeFile(fileData) {
  const response = await api.post('challenge-files/', fileData);
  return response.data;
}

export async function updateChallengeFile(fileId, fileData) {
  const response = await api.patch(
    `challenge-files/${encodeURIComponent(fileId)}/`,
    fileData
  );
  return response.data;
}

export async function deleteChallengeFile(fileId) {
  const response = await api.delete(
    `challenge-files/${encodeURIComponent(fileId)}/`
  );
  return response.data;
}

export async function downloadChallengeFile(fileId) {
  const response = await api.get(
    `challenge-files/${encodeURIComponent(fileId)}/download/`,
    { responseType: 'blob' }
  );
  return response.data;
}

export async function getCADModels(params, signal) {
  const response = await api.get('cad-models/', { params, signal });
  return response.data;
}

export async function getCADModel(modelId, signal) {
  const response = await api.get(
    `cad-models/${encodeURIComponent(modelId)}/`,
    { signal }
  );
  return response.data;
}

export async function createCADModel(modelData) {
  const response = await api.post('cad-models/', modelData);
  return response.data;
}

export async function updateCADModel(modelId, modelData) {
  const response = await api.patch(
    `cad-models/${encodeURIComponent(modelId)}/`,
    modelData
  );
  return response.data;
}

export async function deleteCADModel(modelId) {
  const response = await api.delete(
    `cad-models/${encodeURIComponent(modelId)}/`
  );
  return response.data;
}

export async function downloadCADModel(modelId, config = {}) {
  return api.get(
    `cad-models/${encodeURIComponent(modelId)}/download/`,
    { ...config, responseType: 'blob' }
  );
}

export async function getPaymentServices(signal) {
  const response = await api.get('payments/services/', { signal });
  return response.data;
}

export async function getPayments(signal) {
  const response = await api.get('payments/', { signal });
  return response.data;
}

export async function initiatePayment(paymentData) {
  const response = await api.post('payments/create/', paymentData);
  return response.data;
}

export async function getPayment(paymentId, signal) {
  const response = await api.get(
    `payments/${encodeURIComponent(paymentId)}/`,
    { signal }
  );
  return response.data;
}

// Display useful API errors
export function getApiErrorMessage(error, fallback) {
  if (!axios.isAxiosError(error)) {
    return fallback;
  }

  const { response } = error;

  if (!response) {
    return 'Cannot reach the server. Check that the Django backend is running.';
  }

  if (response.status === 403) {
    return 'Your session may have expired or CSRF verification failed. Sign in again and retry.';
  }

  const data = response.data;

  if (typeof data?.detail === 'string') {
    return data.detail;
  }

  if (data && typeof data === 'object') {
    const fieldErrors = Object.entries(data).flatMap(([field, messages]) => {
      const values = Array.isArray(messages) ? messages : [messages];

      return values
        .filter((message) => typeof message === 'string')
        .map((message) => `${field}: ${message}`);
    });

    if (fieldErrors.length > 0) {
      return fieldErrors.join(' ');
    }
  }

  return `${fallback} (HTTP ${response.status}).`;
}

export default api;