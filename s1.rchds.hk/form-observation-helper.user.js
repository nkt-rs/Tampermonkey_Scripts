// ==UserScript==
// @name         Enter to next row + Default 36. on 體溫 + Select text + Responsive Grid Fix
// @namespace    http://tampermonkey.net/
// @version      2026-12-17
// @description  Navigate vertically with Enter/Shift+Enter, default "36." in empty 體溫 cells, select text in non-empty fields, and keep RadGrid readable when viewport width shrinks
// @author       You
// @match        https://s1.rchds.hk/edit/form_observation.aspx*
// @icon         https://www.google.com/s2/favicons?sz=64&domain=rchds.hk
// @updateURL    https://raw.githubusercontent.com/nkt-rs/userscripts/main/s1.rchds.hk/form-observation-helper.user.js
// @downloadURL  https://raw.githubusercontent.com/nkt-rs/userscripts/main/s1.rchds.hk/form-observation-helper.user.js
// @grant        none
// ==/UserScript==

(function () {
    'use strict';

    const DEFAULT_TEMP = "36.";
    const TEMP_HEADER_TEXT = "體溫";
    const ROW_SELECTOR = ".rgMasterTable > tbody > tr[class^='rg']";
    const INPUT_SELECTOR = "td > span > input:not([id$='ClientState']):not([type='hidden'])";

    function applyTableLayoutFix() {
        const styleId = "tm-radgrid-layout-fix";
        if (document.getElementById(styleId)) return;

        const style = document.createElement("style");
        style.id = styleId;
        style.textContent = `
            html, body, form {
                max-width: 100% !important;
                overflow-x: auto !important;
            }

            .RadGrid,
            .rgHeaderDiv,
            .rgDataDiv {
                max-width: 100% !important;
                overflow-x: auto !important;
            }

            .rgMasterTable {
                width: 1800px !important;
                min-width: 1800px !important;
                table-layout: fixed !important;
            }

            .rgMasterTable th,
            .rgMasterTable td {
                overflow: hidden !important;
                word-break: keep-all;
                overflow-wrap: break-word;
                box-sizing: border-box;
            }

            .rgMasterTable input[type="text"] {
                width: 100% !important;
                min-width: 36px;
                box-sizing: border-box;
            }
        `;
        (document.head || document.documentElement).appendChild(style);
    }

    function isEditableInput(el) {
        if (!el || !el.matches || !el.matches(INPUT_SELECTOR)) return false;
        if (el.disabled || el.readOnly) return false;
        return el.offsetParent !== null;
    }

    function getVisibleInputs(root = document) {
        return Array.from(root.querySelectorAll(INPUT_SELECTOR)).filter(isEditableInput);
    }

    function getRowElementCount() {
        const rows = Array.from(document.querySelectorAll(ROW_SELECTOR));
        for (const row of rows) {
            const count = getVisibleInputs(row).length;
            if (count > 0) return count;
        }
        return 0;
    }

    function getTempColumnIndex() {
        const headers = Array.from(document.querySelectorAll(".rgMasterTable thead th, .rgHeader"));
        const visibleHeaders = headers.filter((th) => th.offsetParent !== null);
        return visibleHeaders.findIndex((th) => th.textContent && th.textContent.includes(TEMP_HEADER_TEXT));
    }

    function isInTempColumn(input) {
        const tempColIndex = getTempColumnIndex();
        if (tempColIndex === -1) return false;

        const row = input.closest("tr");
        if (!row) return false;

        const visibleCells = Array.from(row.children).filter(
            (cell) => cell.tagName === "TD" && cell.offsetParent !== null
        );
        const targetCell = visibleCells[tempColIndex];
        return Boolean(targetCell && targetCell.contains(input));
    }

    function selectAllSafely(input) {
        if (!input || typeof input.select !== "function") return;
        requestAnimationFrame(() => {
            if (document.activeElement === input && input.value.length > 0) {
                input.select();
            }
        });
    }

    applyTableLayoutFix();

    if (window.EnterKeyNavigation) {
        document.removeEventListener("keydown", window.EnterKeyNavigation);
    }
    if (window.FieldFocusInHandler) {
        document.removeEventListener("focusin", window.FieldFocusInHandler);
    }

    window.FieldFocusInHandler = function (event) {
        const target = event.target;
        if (!isEditableInput(target)) return;

        const isEmpty = target.value.trim() === "";

        if (isEmpty && isInTempColumn(target)) {
            target.value = DEFAULT_TEMP;
            const len = target.value.length;
            if (typeof target.setSelectionRange === "function") {
                target.setSelectionRange(len, len);
            }
            target.dispatchEvent(new Event("input", { bubbles: true }));
            target.dispatchEvent(new Event("change", { bubbles: true }));
            return;
        }

        if (!isEmpty) {
            selectAllSafely(target);
        }
    };

    window.EnterKeyNavigation = function (event) {
        if (event.key !== "Enter" || event.isComposing) return;

        const active = document.activeElement;
        if (!isEditableInput(active)) return;

        const inputs = getVisibleInputs(document);
        const currentIndex = inputs.indexOf(active);
        const step = getRowElementCount();

        if (currentIndex === -1 || step <= 0) return;

        event.preventDefault();

        const nextIndex = event.shiftKey
            ? currentIndex - step
            : currentIndex + step;

        if (nextIndex >= 0 && nextIndex < inputs.length) {
            inputs[nextIndex].focus();
        }
    };

    document.addEventListener("focusin", window.FieldFocusInHandler);
    document.addEventListener("keydown", window.EnterKeyNavigation);
})();