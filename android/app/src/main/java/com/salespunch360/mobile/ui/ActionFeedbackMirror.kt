package com.salespunch360.mobile.ui

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.launch

private val failureWords = Regex(
 "could not|couldn't|cannot|can't|failed|failure|error|denied|not allowed|invalid|try again|retry|required|unable|permission|changed elsewhere|no longer|expired",
 RegexOption.IGNORE_CASE,
)

/** Classifies a server/client feedback line as a failure so it is announced as an error. */
fun isFailureFeedback(text: String): Boolean = failureWords.containsMatchIn(text)

/**
 * C09 — mirrors a ViewModel's existing backend-confirmed inline feedback onto the global
 * [AppFeedback] bus so the confirmation/failure stays visible after dialogs or editors close.
 *
 * - A newly set [message] is announced (as an error when it reads as a failure).
 * - A newly set [error] is announced as an error.
 * - When [saving] transitions true → false with no new message and no error, [defaultSuccess]
 *   is announced. This only fires after the awaited backend call returns, so it is confirmed.
 * Existing inline state is untouched; this only adds the global announcement.
 */
fun <T> ViewModel.mirrorActionFeedback(
 state: StateFlow<T>,
 message: (T) -> String? = { null },
 error: (T) -> String? = { null },
 saving: (T) -> Boolean = { false },
 defaultSuccess: String? = null,
) {
 viewModelScope.launch {
  var previous: T = state.value
  state.collect { current ->
   if (current === previous) return@collect
   val newMessage = message(current)?.takeIf { it.isNotBlank() && it != message(previous) }
   val newError = error(current)?.takeIf { it.isNotBlank() && it != error(previous) }
   when {
    newError != null -> AppFeedback.showError(newError)
    newMessage != null -> if (isFailureFeedback(newMessage)) AppFeedback.showError(newMessage) else AppFeedback.showSuccess(newMessage)
    defaultSuccess != null && saving(previous) && !saving(current) && error(current).isNullOrBlank() -> AppFeedback.showSuccess(defaultSuccess)
   }
   previous = current
  }
 }
}
