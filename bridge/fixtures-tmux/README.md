# Screens for the tmux stand-in's state reader

Real screens, kept as plain text with trailing spaces removed, for `bridge/tmux-state.test.mjs`.

`claude-*.txt` are Claude Code 2.1.356 in a tmux 3.4 pane 110 columns wide, captured with
`tmux capture-pane -p` on 2026-12-22 from its first start in an empty folder to its prompt:
the theme list, the security notes, "Trust this folder?" (and again with the pointer moved
down one), and the prompt. No message was sent to it. The folder's path was replaced with
`/home/owner/project`.

`codex-*.txt` are from the snapshot files Codex's own test suite keeps of its screens:
https://github.com/openai/codex, `codex-rs/tui/src/**/snapshots/*.snap`, at commit
`acf9ff28142316165befbe97536e1493bc263056`, Apache License 2.0. Each is the screen text of
one snapshot, with the snapshot file's header and quoting removed:

| File | Snapshot |
| --- | --- |
| codex-approval-exec.txt | chatwidget/tests: approval_modal_exec |
| codex-approval-patch.txt | chatwidget/tests: approval_modal_patch |
| codex-approval-network.txt | bottom_pane/approval_overlay/tests: network_exec_prompt |
| codex-approval-over-working.txt | chatwidget/tests: status_widget_and_approval_modal |
| codex-question-options.txt | bottom_pane/request_user_input/tests: request_user_input_options |
| codex-working.txt | chatwidget/tests: status_widget_active |
| codex-working-partial-answer.txt | chatwidget/tests: single_line_partial_answer_keeps_working_status |
| codex-working-exec.txt | chatwidget/tests: chatwidget_exec_and_status_layout_vt100_snapshot |
| codex-working-queued.txt | chatwidget/tests: chatwidget_tall |
| codex-prompt.txt | chatwidget/tests: misalignment_turn_end_cleared_composer |
| codex-permissions-menu.txt | chatwidget/tests: approvals_selection_popup |

These are screens a test suite renders, not sessions recorded while Codex worked.
