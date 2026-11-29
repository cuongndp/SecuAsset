document.addEventListener("DOMContentLoaded", () => {

    // ==========================================
    // 1. DỮ LIỆU BÁO CÁO MẪU
    // ==========================================

    const initialReports = [
        { id: 1, code: "BC-0001", name: "Báo cáo tổng hợp tài sản quý 4/2026", type: "Tổng hợp tài sản", period: "Quý 4/2026", author: "Nguyễn Minh Anh", date: "2026-11-28", status: "Bản nháp", note: "Đang chờ số liệu kiểm kê cuối quý." },
        { id: 2, code: "BC-0002", name: "Báo cáo chi phí bảo trì tháng 11", type: "Bảo trì", period: "Tháng 11/2026", author: "Lê Hoàng Minh", date: "2026-11-27", status: "Đã phát hành", note: "" },
        { id: 3, code: "BC-0003", name: "Báo cáo bàn giao tài sản tháng 10", type: "Bàn giao", period: "Tháng 10/2026", author: "Phạm Ngọc Lan", date: "2026-11-03", status: "Đã phát hành", note: "" },
        { id: 4, code: "BC-0004", name: "Kết quả kiểm kê kho tài sản", type: "Kiểm kê", period: "Quý 4/2026", author: "Hoàng Văn Nam", date: "2026-10-22", status: "Đã phát hành", note: "Có 2 tài sản chênh lệch." },
        { id: 5, code: "BC-0005", name: "Báo cáo khấu hao tài sản năm 2026", type: "Khấu hao", period: "Năm 2026", author: "Trần Thu Hà", date: "2026-11-20", status: "Bản nháp", note: "" },
        { id: 6, code: "BC-0006", name: "Báo cáo tổng hợp tài sản quý 3/2026", type: "Tổng hợp tài sản", period: "Quý 3/2026", author: "Nguyễn Minh Anh", date: "2026-10-05", status: "Đã lưu trữ", note: "" },
        { id: 7, code: "BC-0007", name: "Báo cáo bảo trì quý 3/2026", type: "Bảo trì", period: "Quý 3/2026", author: "Lê Hoàng Minh", date: "2026-10-04", status: "Đã lưu trữ", note: "" },
        { id: 8, code: "BC-0008", name: "Báo cáo khấu hao tài sản năm 2025", type: "Khấu hao", period: "Năm 2025", author: "Trần Thu Hà", date: "2025-12-31", status: "Đã lưu trữ", note: "" }
    ];

    // Số liệu tổng quan (dữ liệu mẫu, khớp với trang Danh sách tài sản)
    const overview = {
        stats: [
            { label: "Tổng tài sản", value: "128", note: "Toàn cơ quan, doanh nghiệp" },
            { label: "Tổng nguyên giá", value: "2.350.000.000 ₫", note: "Theo sổ sách" },
            { label: "Đang bảo trì", value: "9", note: "Chiếm 7% tổng tài sản" },
            { label: "Chi phí bảo trì tháng 11", value: "18.450.000 ₫", note: "Tăng 6% so với tháng 10" }
        ],
        departments: [
            ["Công nghệ thông tin", 46],
            ["Hành chính", 31],
            ["Kinh doanh", 27],
            ["Kế toán", 24]
        ],
        statuses: [
            ["Đang sử dụng", 95, "#0d987d"],
            ["Trong kho", 24, "#8a9aa3"],
            ["Đang bảo trì", 9, "#d99a17"]
        ]
    };

    const STORAGE_KEY = "guardly_reports";

    let reports = loadData();
    let filteredReports = [...reports];

    let currentPage = 1;
    const pageSize = 5;

    let editingId = null;

    // ==========================================
    // 2. LẤY CÁC ELEMENT HTML
    // ==========================================

    const $ = id => document.getElementById(id);

    const tableBody = $("reportTableBody");
    const searchInput = $("searchInput");
    const typeFilter = $("typeFilter");
    const statusFilter = $("statusFilter");
    const yearFilter = $("yearFilter");
    const reportModal = $("reportModal");
    const detailModal = $("detailModal");
    const reportForm = $("reportForm");

    // ==========================================
    // 3. ĐỌC VÀ LƯU LOCALSTORAGE
    // ==========================================

    function loadData() {
        try {
            const saved = localStorage.getItem(STORAGE_KEY);

            if (saved === null) {
                return JSON.parse(JSON.stringify(initialReports));
            }

            const parsed = JSON.parse(saved);

            if (!Array.isArray(parsed)) {
                throw new Error("Dữ liệu không hợp lệ");
            }

            return parsed;

        } catch (error) {
            console.error("Không thể đọc dữ liệu:", error);
            return JSON.parse(JSON.stringify(initialReports));
        }
    }

    function saveData() {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(reports));
            return true;

        } catch (error) {
            console.error("Không thể lưu dữ liệu:", error);
            alert("Lưu dữ liệu thất bại!");
            return false;
        }
    }

    // ==========================================
    // 4. HÀM TIỆN ÍCH
    // ==========================================

    function escapeHTML(value) {
        return String(value ?? "").replace(/[&<>"']/g, char => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        })[char]);
    }

    function formatDate(value) {
        if (!value) return "—";
        const [y, m, d] = value.split("-");
        return `${d}/${m}/${y}`;
    }

    function getStatusClass(status) {
        const classes = {
            "Bản nháp": "status-draft",
            "Đã phát hành": "status-published",
            "Đã lưu trữ": "status-archived"
        };
        return classes[status] || "status-draft";
    }

    function getTypeClass(type) {
        const classes = {
            "Tổng hợp tài sản": "type-asset",
            "Bảo trì": "type-maintain",
            "Bàn giao": "type-handover",
            "Kiểm kê": "type-stock",
            "Khấu hao": "type-deprec"
        };
        return classes[type] || "type-asset";
    }

    // ==========================================
    // 5. TỔNG QUAN SỐ LIỆU VÀ BIỂU ĐỒ
    // ==========================================

    function renderOverview() {

        $("statsGrid").innerHTML = overview.stats.map(item => `
            <div class="stat-card">
                <span>${escapeHTML(item.label)}</span>
                <strong>${escapeHTML(item.value)}</strong>
                <small>${escapeHTML(item.note)}</small>
            </div>
        `).join("");

        const bars = rows => {
            const max = Math.max(...rows.map(r => r[1]));
            return rows.map(([label, value, color]) => `
                <div class="bar-row">
                    <span>${escapeHTML(label)}</span>
                    <div class="bar-track">
                        <div class="bar-fill"
                             style="width:${Math.round(value / max * 100)}%;${color ? "background:" + color : ""}">
                        </div>
                    </div>
                    <span class="bar-value">${value}</span>
                </div>
            `).join("");
        };

        $("deptChart").innerHTML = bars(overview.departments);
        $("statusChart").innerHTML = bars(overview.statuses);
    }

    function updateStatistics() {

        const count = status =>
            reports.filter(item => item.status === status).length;

        $("totalCount").textContent = reports.length + " báo cáo";
        $("draftCount").textContent = "Bản nháp: " + count("Bản nháp");
        $("publishedCount").textContent = "Đã phát hành: " + count("Đã phát hành");
        $("archivedCount").textContent = "Đã lưu trữ: " + count("Đã lưu trữ");
        $("tableTotal").textContent =
            "Tổng cộng " + filteredReports.length + " báo cáo";
    }

    // ==========================================
    // 6. HIỂN THỊ DANH SÁCH BÁO CÁO
    // ==========================================

    function renderTable() {

        const totalPages = Math.max(
            1,
            Math.ceil(filteredReports.length / pageSize)
        );

        currentPage = Math.min(currentPage, totalPages);

        const start = (currentPage - 1) * pageSize;

        const pageItems = filteredReports.slice(start, start + pageSize);

        if (pageItems.length === 0) {

            tableBody.innerHTML = `
                <tr>
                    <td colspan="8" class="empty-row">
                        Không tìm thấy báo cáo phù hợp.
                    </td>
                </tr>
            `;

        } else {

            tableBody.innerHTML = pageItems.map(item => `

                <tr>

                    <td class="checkbox-col">
                        <input type="checkbox" class="row-checkbox" value="${item.id}">
                    </td>

                    <td>
                        <span class="asset-code">${escapeHTML(item.code)}</span>
                    </td>

                    <td>
                        <div class="asset-name">${escapeHTML(item.name)}</div>
                        <span class="asset-serial">Kỳ báo cáo: ${escapeHTML(item.period)}</span>
                    </td>

                    <td>
                        <span class="type-badge ${getTypeClass(item.type)}">
                            ${escapeHTML(item.type)}
                        </span>
                    </td>

                    <td>${escapeHTML(item.author)}</td>

                    <td>${formatDate(item.date)}</td>

                    <td>
                        <span class="status-badge ${getStatusClass(item.status)}">
                            ${escapeHTML(item.status)}
                        </span>
                    </td>

                    <td class="actions">

                        <button class="action-link" data-action="detail" data-id="${item.id}">
                            Chi tiết
                        </button>

                        <button class="action-link" data-action="edit" data-id="${item.id}">
                            Sửa
                        </button>

                        <button class="action-link delete" data-action="delete" data-id="${item.id}">
                            Xóa
                        </button>

                    </td>

                </tr>

            `).join("");
        }

        $("pageInfo").textContent =
            filteredReports.length === 0
                ? "Hiển thị 0 báo cáo"
                : `Hiển thị ${start + 1}–${Math.min(
                    start + pageSize,
                    filteredReports.length
                )} trong ${filteredReports.length} báo cáo`;

        $("currentPage").textContent = currentPage;
        $("prevPage").disabled = currentPage === 1;
        $("nextPage").disabled = currentPage >= totalPages;
        $("selectAll").checked = false;

        updateStatistics();
    }

    // ==========================================
    // 7. TÌM KIẾM VÀ LỌC
    // ==========================================

    function applyFilters() {

        const keyword = searchInput.value.trim().toLowerCase();
        const type = typeFilter.value;
        const status = statusFilter.value;
        const year = yearFilter.value;

        filteredReports = reports.filter(item => {

            const searchContent = [
                item.code,
                item.name,
                item.author
            ].join(" ").toLowerCase();

            return (
                searchContent.includes(keyword) &&
                (!type || item.type === type) &&
                (!status || item.status === status) &&
                (!year || String(item.date).slice(0, 4) === year)
            );
        });

        currentPage = 1;

        renderTable();
    }

    $("filterBtn").addEventListener("click", applyFilters);
    searchInput.addEventListener("input", applyFilters);
    typeFilter.addEventListener("change", applyFilters);
    statusFilter.addEventListener("change", applyFilters);
    yearFilter.addEventListener("change", applyFilters);

    // ==========================================
    // 8. PHÂN TRANG
    // ==========================================

    $("prevPage").addEventListener("click", () => {
        if (currentPage > 1) {
            currentPage--;
            renderTable();
        }
    });

    $("nextPage").addEventListener("click", () => {
        const totalPages = Math.ceil(filteredReports.length / pageSize);
        if (currentPage < totalPages) {
            currentPage++;
            renderTable();
        }
    });

    // ==========================================
    // 9. CHỌN TẤT CẢ
    // ==========================================

    $("selectAll").addEventListener("change", function () {
        document.querySelectorAll(".row-checkbox").forEach(checkbox => {
            checkbox.checked = this.checked;
        });
    });

    // ==========================================
    // 10. MỞ FORM THÊM / SỬA
    // ==========================================

    const fieldIds = {
        code: "rCode", type: "rType", name: "rName", period: "rPeriod",
        author: "rAuthor", date: "rDate", status: "rStatus", note: "rNote"
    };

    function nextCode() {
        const max = reports.reduce((m, item) => {
            const n = parseInt(String(item.code).replace(/\D/g, ""), 10);
            return Number.isNaN(n) ? m : Math.max(m, n);
        }, 0);
        return "BC-" + String(max + 1).padStart(4, "0");
    }

    function openReportModal(item = null) {

        reportForm.reset();

        editingId = item ? item.id : null;

        $("modalTitle").textContent =
            item ? "Chỉnh sửa báo cáo" : "Tạo báo cáo mới";

        $("rCode").readOnly = !!item;

        if (item) {
            Object.entries(fieldIds).forEach(([key, id]) => {
                $(id).value = item[key] ?? "";
            });
        } else {
            $("rCode").value = nextCode();
            $("rDate").value = new Date().toISOString().slice(0, 10);
        }

        reportModal.classList.add("show");
    }

    function closeReportModal() {
        reportModal.classList.remove("show");
        reportForm.reset();
        editingId = null;
        $("rCode").readOnly = false;
    }

    $("addBtn").addEventListener("click", () => openReportModal());
    $("closeModal").addEventListener("click", closeReportModal);
    $("cancelModal").addEventListener("click", closeReportModal);

    // ==========================================
    // 11. THÊM VÀ CẬP NHẬT BÁO CÁO
    // ==========================================

    reportForm.addEventListener("submit", event => {

        event.preventDefault();

        const data = {};

        Object.entries(fieldIds).forEach(([key, id]) => {
            data[key] = $(id).value.trim();
        });

        if (!editingId && reports.some(
            item => item.code.toLowerCase() === data.code.toLowerCase()
        )) {
            alert("Mã báo cáo đã tồn tại!");
            return;
        }

        const wasEditing = !!editingId;

        const previous = reports;

        reports = wasEditing
            ? reports.map(item =>
                item.id === editingId ? { ...item, ...data } : item)
            : [...reports, { id: Date.now(), ...data }];

        if (!saveData()) {
            reports = previous;
            return;
        }

        closeReportModal();

        applyFilters();

        alert(
            wasEditing
                ? "Cập nhật báo cáo thành công!"
                : "Tạo báo cáo thành công!"
        );
    });

    // ==========================================
    // 12. CHI TIẾT / SỬA / XÓA
    // ==========================================

    tableBody.addEventListener("click", event => {

        const button = event.target.closest("[data-action]");

        if (!button) return;

        const id = Number(button.dataset.id);

        const item = reports.find(r => r.id === id);

        if (!item) return;

        const action = button.dataset.action;

        if (action === "detail") showDetail(item);

        if (action === "edit") openReportModal(item);

        if (action === "delete") {

            if (!confirm(`Bạn có chắc muốn xóa báo cáo ${item.code} không?`)) return;

            const previous = reports;

            reports = reports.filter(r => r.id !== id);

            if (!saveData()) {
                reports = previous;
                return;
            }

            applyFilters();

            alert("Đã xóa báo cáo thành công!");
        }
    });

    // ==========================================
    // 13. HIỂN THỊ CHI TIẾT
    // ==========================================

    function showDetail(item) {

        const fields = [
            ["Mã báo cáo", item.code],
            ["Loại báo cáo", item.type],
            ["Tên báo cáo", item.name],
            ["Kỳ báo cáo", item.period],
            ["Người lập", item.author],
            ["Ngày tạo", formatDate(item.date)],
            ["Trạng thái", item.status],
            ["Ghi chú", item.note || "Không có ghi chú"]
        ];

        $("detailContent").innerHTML = fields.map(([label, value]) => `
            <div class="detail-item ${["Tên báo cáo", "Ghi chú"].includes(label) ? "full" : ""}">
                <span>${escapeHTML(label)}</span>
                <strong>${escapeHTML(value)}</strong>
            </div>
        `).join("");

        detailModal.classList.add("show");
    }

    function closeDetailModal() {
        detailModal.classList.remove("show");
    }

    $("closeDetail").addEventListener("click", closeDetailModal);
    $("closeDetailBtn").addEventListener("click", closeDetailModal);

    // ==========================================
    // 14. XUẤT FILE CSV MỞ BẰNG EXCEL
    // ==========================================

    $("exportBtn").addEventListener("click", () => {

        if (filteredReports.length === 0) {
            alert("Không có dữ liệu để xuất!");
            return;
        }

        const headers = [
            "Mã báo cáo", "Tên báo cáo", "Loại báo cáo", "Kỳ báo cáo",
            "Người lập", "Ngày tạo", "Trạng thái", "Ghi chú"
        ];

        const rows = filteredReports.map(item => [
            item.code, item.name, item.type, item.period,
            item.author, formatDate(item.date), item.status, item.note
        ]);

        const csv = "\uFEFF" + [headers, ...rows].map(row =>
            row.map(value =>
                '"' + String(value ?? "").replace(/"/g, '""') + '"'
            ).join(",")
        ).join("\r\n");

        const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });

        const url = URL.createObjectURL(blob);

        const link = document.createElement("a");

        link.href = url;
        link.download = "danh-sach-bao-cao.csv";

        document.body.appendChild(link);
        link.click();
        link.remove();

        URL.revokeObjectURL(url);
    });

    // ==========================================
    // 15. KHÔI PHỤC DỮ LIỆU MẪU
    // ==========================================

    $("restoreBtn").addEventListener("click", () => {

        if (!confirm("Bạn có muốn khôi phục dữ liệu mẫu không? Dữ liệu hiện tại sẽ bị thay thế.")) return;

        const previous = reports;

        reports = JSON.parse(JSON.stringify(initialReports));

        if (!saveData()) {
            reports = previous;
            return;
        }

        searchInput.value = "";
        typeFilter.value = "";
        statusFilter.value = "";
        yearFilter.value = "";

        filteredReports = [...reports];

        currentPage = 1;

        renderTable();

        alert("Đã khôi phục dữ liệu mẫu!");
    });

    // ==========================================
    // 16. ĐÓNG MODAL
    // ==========================================

    [reportModal, detailModal].forEach(modal => {
        modal.addEventListener("click", event => {
            if (event.target === modal) {
                modal.classList.remove("show");
            }
        });
    });

    document.addEventListener("keydown", event => {
        if (event.key === "Escape") {
            closeReportModal();
            closeDetailModal();
        }
    });

    // ==========================================
    // 17. KHỞI TẠO TRANG
    // ==========================================

    filteredReports = [...reports];

    renderOverview();

    renderTable();

});