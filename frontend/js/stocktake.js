document.addEventListener("DOMContentLoaded", () => {

    // ==========================================
    // 1. DỮ LIỆU KIỂM KÊ MẪU
    // ==========================================

    const initialStocktakes = [
        { id: 1, code: "KK-0001", name: "Kiểm kê thiết bị CNTT quý 4", department: "Công nghệ thông tin", owner: "Lê Hoàng Minh", start: "2026-11-20", end: "2026-11-30", total: 42, checked: 30, diff: 3, status: "Đang kiểm kê", note: "Thiếu 2 thiết bị mạng, 1 màn hình sai vị trí." },
        { id: 2, code: "KK-0002", name: "Kiểm kê tài sản phòng Kế toán", department: "Kế toán", owner: "Trần Thu Hà", start: "2026-11-10", end: "2026-11-14", total: 18, checked: 18, diff: 0, status: "Hoàn tất", note: "" },
        { id: 3, code: "KK-0003", name: "Kiểm kê thiết bị văn phòng", department: "Hành chính", owner: "Phạm Ngọc Lan", start: "2026-11-25", end: "2026-12-05", total: 35, checked: 12, diff: 1, status: "Đang kiểm kê", note: "" },
        { id: 4, code: "KK-0004", name: "Kiểm kê thiết bị phòng Kinh doanh", department: "Kinh doanh", owner: "Vũ Đức Thịnh", start: "2026-12-01", end: "2026-12-06", total: 20, checked: 0, diff: 0, status: "Chưa bắt đầu", note: "" },
        { id: 5, code: "KK-0005", name: "Kiểm kê kho tài sản", department: "Hành chính", owner: "Hoàng Văn Nam", start: "2026-10-15", end: "2026-10-20", total: 28, checked: 28, diff: 2, status: "Hoàn tất", note: "2 tài sản không có nhãn mã." },
        { id: 6, code: "KK-0006", name: "Kiểm kê camera và thiết bị an ninh", department: "Công nghệ thông tin", owner: "Nguyễn Văn Nam", start: "2026-10-01", end: "2026-10-05", total: 12, checked: 12, diff: 0, status: "Hoàn tất", note: "" },
        { id: 7, code: "KK-0007", name: "Kiểm kê thiết bị mạng", department: "Công nghệ thông tin", owner: "Bùi Anh Tuấn", start: "2026-12-08", end: "2026-12-12", total: 15, checked: 0, diff: 0, status: "Chưa bắt đầu", note: "" },
        { id: 8, code: "KK-0008", name: "Kiểm kê giữa kỳ phòng Kinh doanh", department: "Kinh doanh", owner: "Ngô Thị Mai", start: "2026-09-15", end: "2026-09-20", total: 22, checked: 5, diff: 0, status: "Đã hủy", note: "Hủy do trùng lịch công tác." }
    ];

    const STORAGE_KEY = "guardly_stocktakes";

    let stocktakes = loadData();
    let filteredStocktakes = [...stocktakes];

    let currentPage = 1;
    const pageSize = 5;

    let editingId = null;

    // ==========================================
    // 2. LẤY CÁC ELEMENT HTML
    // ==========================================

    const $ = id => document.getElementById(id);

    const tableBody = $("stocktakeTableBody");
    const searchInput = $("searchInput");
    const departmentFilter = $("departmentFilter");
    const statusFilter = $("statusFilter");
    const resultFilter = $("resultFilter");
    const stocktakeModal = $("stocktakeModal");
    const detailModal = $("detailModal");
    const stocktakeForm = $("stocktakeForm");

    // ==========================================
    // 3. ĐỌC VÀ LƯU LOCALSTORAGE
    // ==========================================

    function loadData() {
        try {
            const saved = localStorage.getItem(STORAGE_KEY);

            if (saved === null) {
                return JSON.parse(JSON.stringify(initialStocktakes));
            }

            const parsed = JSON.parse(saved);

            if (!Array.isArray(parsed)) {
                throw new Error("Dữ liệu không hợp lệ");
            }

            return parsed;

        } catch (error) {
            console.error("Không thể đọc dữ liệu:", error);
            return JSON.parse(JSON.stringify(initialStocktakes));
        }
    }

    function saveData() {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(stocktakes));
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

    function percent(item) {
        return item.total > 0
            ? Math.round(item.checked / item.total * 100)
            : 0;
    }

    function getStatusClass(status) {
        const classes = {
            "Chưa bắt đầu": "status-notstarted",
            "Đang kiểm kê": "status-running",
            "Hoàn tất": "status-done",
            "Đã hủy": "status-cancel"
        };
        return classes[status] || "status-notstarted";
    }

    // ==========================================
    // 5. CẬP NHẬT THỐNG KÊ
    // ==========================================

    function updateStatistics() {

        const count = status =>
            stocktakes.filter(item => item.status === status).length;

        $("totalCount").textContent = stocktakes.length + " đợt";
        $("runningCount").textContent = "Đang kiểm kê: " + count("Đang kiểm kê");
        $("doneCount").textContent = "Hoàn tất: " + count("Hoàn tất");
        $("notStartedCount").textContent = "Chưa bắt đầu: " + count("Chưa bắt đầu");
        $("tableTotal").textContent =
            "Tổng cộng " + filteredStocktakes.length + " đợt";
    }

    // ==========================================
    // 6. HIỂN THỊ DANH SÁCH ĐỢT KIỂM KÊ
    // ==========================================

    function renderTable() {

        const totalPages = Math.max(
            1,
            Math.ceil(filteredStocktakes.length / pageSize)
        );

        currentPage = Math.min(currentPage, totalPages);

        const start = (currentPage - 1) * pageSize;

        const pageItems = filteredStocktakes.slice(start, start + pageSize);

        if (pageItems.length === 0) {

            tableBody.innerHTML = `
                <tr>
                    <td colspan="9" class="empty-row">
                        Không tìm thấy đợt kiểm kê phù hợp.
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
                        <span class="asset-serial">
                            ${formatDate(item.start)} – ${formatDate(item.end)}
                        </span>
                    </td>

                    <td>${escapeHTML(item.department)}</td>

                    <td>${escapeHTML(item.owner)}</td>

                    <td>
                        <div class="progress">
                            <div class="progress-bar" style="width:${percent(item)}%"></div>
                        </div>
                        <span class="progress-text">
                            ${item.checked}/${item.total} tài sản · ${percent(item)}%
                        </span>
                    </td>

                    <td class="${item.diff > 0 ? "diff-bad" : "diff-zero"}">
                        ${item.diff > 0 ? item.diff + " tài sản" : "Khớp"}
                    </td>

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
            filteredStocktakes.length === 0
                ? "Hiển thị 0 đợt"
                : `Hiển thị ${start + 1}–${Math.min(
                    start + pageSize,
                    filteredStocktakes.length
                )} trong ${filteredStocktakes.length} đợt`;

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
        const department = departmentFilter.value;
        const status = statusFilter.value;
        const result = resultFilter.value;

        filteredStocktakes = stocktakes.filter(item => {

            const searchContent = [
                item.code,
                item.name,
                item.owner
            ].join(" ").toLowerCase();

            return (
                searchContent.includes(keyword) &&
                (!department || item.department === department) &&
                (!status || item.status === status) &&
                (!result ||
                    (result === "diff" ? item.diff > 0 : item.diff === 0))
            );
        });

        currentPage = 1;

        renderTable();
    }

    $("filterBtn").addEventListener("click", applyFilters);
    searchInput.addEventListener("input", applyFilters);
    departmentFilter.addEventListener("change", applyFilters);
    statusFilter.addEventListener("change", applyFilters);
    resultFilter.addEventListener("change", applyFilters);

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
        const totalPages = Math.ceil(filteredStocktakes.length / pageSize);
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
        code: "sCode", name: "sName", department: "sDepartment",
        owner: "sOwner", start: "sStart", end: "sEnd",
        total: "sTotal", checked: "sChecked", diff: "sDiff",
        status: "sStatus", note: "sNote"
    };

    function nextCode() {
        const max = stocktakes.reduce((m, item) => {
            const n = parseInt(String(item.code).replace(/\D/g, ""), 10);
            return Number.isNaN(n) ? m : Math.max(m, n);
        }, 0);
        return "KK-" + String(max + 1).padStart(4, "0");
    }

    function openStocktakeModal(item = null) {

        stocktakeForm.reset();

        editingId = item ? item.id : null;

        $("modalTitle").textContent =
            item ? "Chỉnh sửa đợt kiểm kê" : "Tạo đợt kiểm kê";

        $("sCode").readOnly = !!item;

        if (item) {
            Object.entries(fieldIds).forEach(([key, id]) => {
                $(id).value = item[key] ?? "";
            });
        } else {
            $("sCode").value = nextCode();
            $("sStart").value = new Date().toISOString().slice(0, 10);
        }

        stocktakeModal.classList.add("show");
    }

    function closeStocktakeModal() {
        stocktakeModal.classList.remove("show");
        stocktakeForm.reset();
        editingId = null;
        $("sCode").readOnly = false;
    }

    $("addBtn").addEventListener("click", () => openStocktakeModal());
    $("closeModal").addEventListener("click", closeStocktakeModal);
    $("cancelModal").addEventListener("click", closeStocktakeModal);

    // ==========================================
    // 11. THÊM VÀ CẬP NHẬT ĐỢT KIỂM KÊ
    // ==========================================

    stocktakeForm.addEventListener("submit", event => {

        event.preventDefault();

        const data = {};

        Object.entries(fieldIds).forEach(([key, id]) => {
            data[key] = $(id).value.trim();
        });

        ["total", "checked", "diff"].forEach(key => {
            data[key] = Number(data[key]);
        });

        if (!editingId && stocktakes.some(
            item => item.code.toLowerCase() === data.code.toLowerCase()
        )) {
            alert("Mã đợt kiểm kê đã tồn tại!");
            return;
        }

        if (data.end < data.start) {
            alert("Ngày kết thúc phải sau hoặc bằng ngày bắt đầu!");
            return;
        }

        if (data.checked > data.total) {
            alert("Số tài sản đã kiểm kê không được lớn hơn tổng số tài sản!");
            return;
        }

        if (data.diff > data.checked) {
            alert("Số tài sản chênh lệch không được lớn hơn số đã kiểm kê!");
            return;
        }

        const wasEditing = !!editingId;

        const previous = stocktakes;

        stocktakes = wasEditing
            ? stocktakes.map(item =>
                item.id === editingId ? { ...item, ...data } : item)
            : [...stocktakes, { id: Date.now(), ...data }];

        if (!saveData()) {
            stocktakes = previous;
            return;
        }

        closeStocktakeModal();

        applyFilters();

        alert(
            wasEditing
                ? "Cập nhật đợt kiểm kê thành công!"
                : "Tạo đợt kiểm kê thành công!"
        );
    });

    // ==========================================
    // 12. CHI TIẾT / SỬA / XÓA
    // ==========================================

    tableBody.addEventListener("click", event => {

        const button = event.target.closest("[data-action]");

        if (!button) return;

        const id = Number(button.dataset.id);

        const item = stocktakes.find(s => s.id === id);

        if (!item) return;

        const action = button.dataset.action;

        if (action === "detail") showDetail(item);

        if (action === "edit") openStocktakeModal(item);

        if (action === "delete") {

            if (!confirm(`Bạn có chắc muốn xóa đợt kiểm kê ${item.code} không?`)) return;

            const previous = stocktakes;

            stocktakes = stocktakes.filter(s => s.id !== id);

            if (!saveData()) {
                stocktakes = previous;
                return;
            }

            applyFilters();

            alert("Đã xóa đợt kiểm kê thành công!");
        }
    });

    // ==========================================
    // 13. HIỂN THỊ CHI TIẾT
    // ==========================================

    function showDetail(item) {

        const fields = [
            ["Mã đợt", item.code],
            ["Trạng thái", item.status],
            ["Tên đợt kiểm kê", item.name],
            ["Phòng ban", item.department],
            ["Người phụ trách", item.owner],
            ["Thời gian", `${formatDate(item.start)} – ${formatDate(item.end)}`],
            ["Tổng số tài sản", item.total],
            ["Đã kiểm kê", `${item.checked} (${percent(item)}%)`],
            ["Chênh lệch", item.diff > 0 ? item.diff + " tài sản" : "Khớp hoàn toàn"],
            ["Còn lại", item.total - item.checked],
            ["Ghi chú", item.note || "Không có ghi chú"]
        ];

        $("detailContent").innerHTML = fields.map(([label, value]) => `
            <div class="detail-item ${["Tên đợt kiểm kê", "Ghi chú"].includes(label) ? "full" : ""}">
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

        if (filteredStocktakes.length === 0) {
            alert("Không có dữ liệu để xuất!");
            return;
        }

        const headers = [
            "Mã đợt", "Tên đợt kiểm kê", "Phòng ban", "Người phụ trách",
            "Ngày bắt đầu", "Ngày kết thúc", "Tổng số tài sản",
            "Đã kiểm kê", "Chênh lệch", "Trạng thái", "Ghi chú"
        ];

        const rows = filteredStocktakes.map(item => [
            item.code, item.name, item.department, item.owner,
            formatDate(item.start), formatDate(item.end), item.total,
            item.checked, item.diff, item.status, item.note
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
        link.download = "danh-sach-kiem-ke.csv";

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

        const previous = stocktakes;

        stocktakes = JSON.parse(JSON.stringify(initialStocktakes));

        if (!saveData()) {
            stocktakes = previous;
            return;
        }

        searchInput.value = "";
        departmentFilter.value = "";
        statusFilter.value = "";
        resultFilter.value = "";

        filteredStocktakes = [...stocktakes];

        currentPage = 1;

        renderTable();

        alert("Đã khôi phục dữ liệu mẫu!");
    });

    // ==========================================
    // 16. ĐÓNG MODAL
    // ==========================================

    [stocktakeModal, detailModal].forEach(modal => {
        modal.addEventListener("click", event => {
            if (event.target === modal) {
                modal.classList.remove("show");
            }
        });
    });

    document.addEventListener("keydown", event => {
        if (event.key === "Escape") {
            closeStocktakeModal();
            closeDetailModal();
        }
    });

    // ==========================================
    // 17. KHỞI TẠO TRANG
    // ==========================================

    filteredStocktakes = [...stocktakes];

    renderTable();

});