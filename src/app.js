import { createApp, defineAsyncComponent } from "vue";
import {
  encodeUserDataForUrl,
  loadInitialAppState,
  serializeLocalStorageData,
  serializeUserData,
} from "./default-state.js";
import {
  calculateEmployerMatchAllocation,
  calculateRequiredMinimumDistribution,
  allocateRequiredDistribution,
  calculateCashFlowForPeriod,
  calculateInvestmentYearEndChange,
  calculateUnfundedAdditionalExpense,
  calculateMedicareAnnualPremium,
  getMedicareLookbackMagi,
  calculatePercentOfMonthsLeftInYear,
  calculateGain,
  calculateInsuranceSpendingForYear,
  calculateHouseholdSSBenefits,
  calculateSSToTax,
  getRowTitle,
  calculateCapitalGainTax,
  calculateNIIT,
  calculateFica,
  convertToTodaysDollars,
  inflateFromTodaysDollars,
  estimateMedicarePremiumsForAllYears,
  getTaxBracketsForYear as getTaxBracketsForYearHelper,
  getIncomeForBracketAndYear,
  calculateOrdinaryIncomeTaxForYear as calculateOrdinaryIncomeTaxForYearHelper,
} from "./calculator.js";
import { toDollar, toPercent } from "./formatters.js";

let chartInstance;

function updateChart(yearlyData, inflation, showTodaysDollars) {
  const chartParent = document.getElementById("chartParent");
  if (!chartParent) return;
  chartInstance?.destroy();
  chartInstance = null;
  if (!Array.isArray(yearlyData) || yearlyData.length === 0) {
    chartParent.innerHTML = "";
    chartParent.style.display = "none";
    return;
  }
  chartParent.innerHTML = "";
  chartParent.style.display = "none";
  chartParent.innerHTML = '<canvas id="chart1"></canvas>';
  chartParent.style.display = "block";
  const currentYear = new Date().getFullYear();
  const displayAmount = (amount, year) =>
    showTodaysDollars
      ? convertToTodaysDollars(amount, year, inflation, currentYear)
      : amount;
  const labels = yearlyData.map((x) => x.age);
  const data = {
    labels,
    datasets: [
      {
        label: "Taxable Brokerage Balance",
        data: yearlyData.map((x) =>
          displayAmount(x.yearEndInvestmentBalance, x.year),
        ),
        borderColor: "#2563eb",
        backgroundColor: "rgba(37, 99, 235, 0.3)",
        borderWidth: 2,
        pointRadius: 0,
        pointHoverRadius: 4,
        tension: 0.25,
        fill: true,
        stack: "balances",
      },
      {
        label: "Roth Balance",
        data: yearlyData.map((x) =>
          displayAmount(x.yearEndRothBalance, x.year),
        ),
        borderColor: "#0f9f8f",
        backgroundColor: "rgba(15, 159, 143, 0.3)",
        borderWidth: 2,
        pointRadius: 0,
        pointHoverRadius: 4,
        tension: 0.25,
        fill: true,
        stack: "balances",
      },
      {
        label: "Pretax Balance",
        data: yearlyData.map((x) =>
          displayAmount(x.yearEndPretaxBalance, x.year),
        ),
        borderColor: "#8b5cf6",
        backgroundColor: "rgba(139, 92, 246, 0.3)",
        borderWidth: 2,
        pointRadius: 0,
        pointHoverRadius: 4,
        tension: 0.25,
        fill: true,
        stack: "balances",
      },
      {
        label: "Year-End Net Worth",
        data: yearlyData.map((x) => displayAmount(x.yearEndNetWorth, x.year)),
        borderColor: "#0f172a",
        backgroundColor: "#0f172a",
        borderWidth: 3,
        pointRadius: 0,
        pointHoverRadius: 5,
        tension: 0.25,
        fill: false,
        stack: "total",
      },
    ],
  };
  chartInstance = new Chart(document.getElementById("chart1"), {
    type: "line",
    data,
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: {
        mode: "index",
        intersect: false,
      },
      plugins: {
        legend: {
          position: "bottom",
          labels: {
            usePointStyle: true,
            pointStyle: "circle",
            padding: 18,
            color: "#475569",
            font: { family: "Manrope", weight: "600" },
          },
        },
        tooltip: {
          backgroundColor: "#0f172a",
          titleFont: { family: "Manrope", weight: "700" },
          bodyFont: { family: "Manrope" },
          padding: 12,
          callbacks: {
            title: (items) => `Age ${items[0].label}`,
            label: (context) =>
              `${context.dataset.label}: ${new Intl.NumberFormat("en-US", {
                style: "currency",
                currency: "USD",
                maximumFractionDigits: 0,
              }).format(context.parsed.y)}`,
          },
        },
      },
      scales: {
        x: {
          stacked: true,
          grid: { display: false },
          ticks: { color: "#64748b" },
          title: {
            display: true,
            text: "Age",
            color: "#64748b",
            font: { family: "Manrope", weight: "600" },
          },
        },
        y: {
          stacked: true,
          beginAtZero: true,
          grid: { color: "rgba(148, 163, 184, 0.2)" },
          ticks: {
            color: "#64748b",
            callback: (value) =>
              new Intl.NumberFormat("en-US", {
                style: "currency",
                currency: "USD",
                notation: "compact",
                maximumFractionDigits: 1,
              }).format(value),
          },
        },
      },
    },
  });
}

function clampNumber(value, fallback = 0) {
  const numericValue = Number(value);
  return Number.isFinite(numericValue) ? numericValue : fallback;
}

function getAfterWorkPlanLink(data) {
  const person = data?.person ?? {};
  const currentAge = clampNumber(person.age, 0);
  const currentYear = new Date().getFullYear();
  const retirementAge = clampNumber(person.retirement?.age, currentAge);
  const deceasedAge = clampNumber(person.deceased?.age, currentAge + 30);
  const annualSalary =
    clampNumber(person.salary, 0) + clampNumber(person.spouse?.salary, 0);
  const annualSSIncome = clampNumber(person.ss?.perMonth, 0) * 12;
  const pretaxBalance = clampNumber(person.pretaxBalance, 0);
  const rothBalance = clampNumber(person.roth, 0);
  const investmentBalance = clampNumber(person.investment, 0);
  const totalPortfolioValue = pretaxBalance + rothBalance + investmentBalance;

  const toStartYearNumber = (age) =>
    Math.max(1, Math.round(age - currentAge + 1));

  const params = new URLSearchParams();
  params.set("equitiesInitialRatio", "100");
  params.set("equitiesFinalRatio", "100");
  params.set("bondsInitialRatio", "0");
  params.set("bondsFinalRatio", "0");
  params.set("cashInitialRatio", "0");
  params.set("cashFinalRatio", "0");
  params.set("cashGrowth", "6");
  params.set("gkInitialWithdrawal", "120000");
  params.set("gkLowerLimitAdjustment", "10");
  params.set("gkModifiedWithdrawalRule", "true");
  params.set("gkUpperLimitAdjustment", "10");
  params.set("gkWithdrawalLowerLimit", "20");
  params.set("gkWithdrawalUpperLimit", "20");
  params.set("minWithdrawalLimit", "100000");
  params.set("maxWithdrawalLimit", "200000");
  params.set("minWithdrawalLimitEnabled", "true");
  params.set("maxWithdrawalLimitEnabled", "true");
  params.set("initialPortfolioValue", String(Math.round(totalPortfolioValue)));
  params.set(
    "numberOfYears",
    String(Math.max(1, Math.round(deceasedAge - currentAge))),
  );
  params.set("retirementStartingAge", String(retirementAge));
  params.set("retirementStartAge", String(retirementAge));
  params.set("birthYear", String(currentYear - currentAge));
  params.set(
    "pretaxGrowthRatePct",
    String(clampNumber(data?.annualReturn?.beforeRetirement, 6)),
  );
  params.set(
    "rothGrowthRatePct",
    String(clampNumber(data?.annualReturn?.beforeRetirement, 6)),
  );
  params.set(
    "brokerageGrowthRatePct",
    String(clampNumber(data?.annualReturn?.afterRetirement, 6)),
  );
  params.set(
    "bondsGrowthRatePct",
    String(clampNumber(data?.annualReturn?.afterRetirement, 6)),
  );
  params.set("inflationRatePct", String(clampNumber(data?.inflation, 3)));
  params.set("maxCashAllocationPct", "0");
  params.set("includeTax", "true");
  params.set("ssIncome", String(Math.round(annualSSIncome)));
  params.set("ssStartAge", String(clampNumber(person.ss?.age, 62)));
  params.set("rothConversionMode", "manual");
  params.set(
    "rothConversionStartAge",
    String(clampNumber(data?.rothConversion?.age, retirementAge)),
  );
  params.set("rothConversionBracketCeiling", "0.22");
  params.set("optimizeRothConversions", "false");
  params.set("optimizeWithdrawalOrder", "true");
  const url = new URL(
    "https://my-after-work-plan.my-after-work-plan.workers.dev/",
  );
  url.search = params.toString();
  return url.toString();
}

const tabComponents = {
  age: defineAsyncComponent(() => import("./tabs/age-tab.js")),
  income: defineAsyncComponent(() => import("./tabs/income-tab.js")),
  savings: defineAsyncComponent(() => import("./tabs/savings-tab.js")),
  spending: defineAsyncComponent(() => import("./tabs/spending-tab.js")),
  roth: defineAsyncComponent(() => import("./tabs/roth-tab.js")),
  taxes: defineAsyncComponent(() => import("./tabs/taxes-tab.js")),
  yearly: defineAsyncComponent(() => import("./tabs/yearly-tab.js")),
  info: defineAsyncComponent(() => import("./tabs/info-tab.js")),
};

function getInitialActiveTab() {
  const savedTab = localStorage.getItem("activeTab");
  return Object.prototype.hasOwnProperty.call(tabComponents, savedTab)
    ? savedTab
    : "age";
}

const app = createApp({
  data() {
    const state = loadInitialAppState();
    return {
      ...state,
      activeTab: getInitialActiveTab(),
      activeSummaryTab: "current",
      showTodaysDollars: localStorage.getItem("showTodaysDollars") === "true",
      shareStatus: "",
      tabs: [
        { id: "age", label: "Age" },
        { id: "income", label: "Income" },
        { id: "savings", label: "Savings" },
        { id: "spending", label: "Spending" },
        { id: "roth", label: "Roth Conversion" },
        { id: "taxes", label: "Taxes & Inflation" },
        { id: "yearly", label: "Yearly Data" },
        { id: "info", label: "Info" },
      ],
      tabComponents,
    };
  },
  template: /* html */ `
    <div class="container-fluid">
      <div class="d-flex justify-content-between align-items-center flex-wrap gap-2">
        <h3>Early Retirement Calculator</h3>
        <div class="d-flex align-items-center flex-wrap gap-2">
          <button class="btn btn-outline-secondary btn-sm" type="button" @click="exportUserData">Export JSON</button>
          <button class="btn btn-outline-primary btn-sm" type="button" @click="copyShareUrl">Copy share URL</button>
          <span class="small" role="status">{{ shareStatus }}</span>
        </div>
      </div>
      <div class="app-resource-links" aria-label="Calculator resources">
        <span class="app-resource-item">
          Source code:
          <a href="https://github.com/rzou9388/retire">View on GitHub</a>
        </span>
        <span class="app-resource-item">
          If calculation below looks good: <a :href="afterWorkPlanLink" target="_blank">plan your retirement next</a>
        </span>
      </div>
      <hr />
      <div class="row calculator-layout">
        <div :class="containerClass">
          <nav>
            <div class="nav nav-tabs" role="tablist">
              <button v-for="tab in tabs" :key="tab.id" class="nav-link" :class="{ active: activeTab === tab.id }" type="button" @click="selectTab(tab.id)">{{ tab.label }}</button>
            </div>
          </nav>
          <div class="tab-content mt-3">
            <div v-for="tab in tabs" :key="tab.id" class="tab-pane" :class="{ active: activeTab === tab.id }" v-show="activeTab === tab.id">
              <component :is="tabComponents[tab.id]" :state="appVm" :actions="actions" />
            </div>
          </div>
        </div>
        <div v-show="activeTab !== 'yearly'" class="col-7 overflow-auto">
          <div class="d-flex justify-content-end align-items-center mb-2">
            <div class="form-check form-switch mb-0">
              <input class="form-check-input" id="right-today-dollars" type="checkbox" role="switch" v-model="showTodaysDollars" />
              <label class="form-check-label" for="right-today-dollars">Display amounts in today's dollars</label>
            </div>
          </div>
          <div id="chartParent" class="chart-panel" style="height:450px;display:none"></div>
          <hr />
          <nav>
            <div class="nav nav-tabs" role="tablist">
              <button class="nav-link" :class="{ active: activeSummaryTab === 'current' }" type="button" @click="activeSummaryTab = 'current'">Current year</button>
              <button class="nav-link" :class="{ active: activeSummaryTab === 'retirement' }" type="button" @click="activeSummaryTab = 'retirement'">Retirement year</button>
              <button class="nav-link" :class="{ active: activeSummaryTab === 'withdraw' }" type="button" @click="activeSummaryTab = 'withdraw'">Penalty free withdraw year</button>
              <button class="nav-link" :class="{ active: activeSummaryTab === 'rmd' }" type="button" @click="activeSummaryTab = 'rmd'">Required Minimum Distribution year</button>
              <button class="nav-link" :class="{ active: activeSummaryTab === 'end' }" type="button" @click="activeSummaryTab = 'end'">End of life year</button>
            </div>
          </nav>
          <div class="tab-content mt-3">
            <div v-show="activeSummaryTab === 'current'" class="tab-pane fade show active" role="tabpanel">
              <h6>Current year <b>{{ new Date().getFullYear() }}</b> (age <b>{{ data.person.age }}</b>)</h6>
              <pre>current net worth:            <b>{{ displayDollar(data.person.roth + data.person.pretaxBalance + data.person.investment, new Date().getFullYear()) }}</b>
projected year-end net worth: <b v-if="data.yearlyData.length">{{ displayDollar(data.yearlyData[0].yearEndNetWorth, data.yearlyData[0].year) }}</b><b v-else>Unavailable</b>
taxable brokerage:            <b>{{ displayDollar(data.person.investment, new Date().getFullYear()) }}</b>
Roth IRA/401k:                <b>{{ displayDollar(data.person.roth, new Date().getFullYear()) }}</b>
IRA/401k:                     <b>{{ displayDollar(data.person.pretaxBalance, new Date().getFullYear()) }}</b></pre>
            </div>
            <div v-show="activeSummaryTab === 'retirement'" class="tab-pane fade show active" role="tabpanel">
              <h6>Retirement year <b>{{ data.person.retirement.year }}</b> (age <b>{{ data.person.retirement.age }}</b>)</h6>
              <pre>net worth:              <b>{{ displayDollar(data.person.retirement.roth + data.person.retirement.pretaxBalance + data.person.retirement.investment, data.person.retirement.year) }}</b>
taxable brokerage:      <b>{{ displayDollar(data.person.retirement.investment, data.person.retirement.year) }}</b>
Roth IRA/401k:          <b>{{ displayDollar(data.person.retirement.roth, data.person.retirement.year) }}</b>
IRA/401k:               <b>{{ displayDollar(data.person.retirement.pretaxBalance, data.person.retirement.year) }}</b></pre>
              <div v-if="data.person.retirement.investment < 0" class="alert alert-danger mt-3">
                Your current retirement plan cannot get you to <b>{{ data.person.retirement.age }}</b>, your taxable balance will be <b>{{ displayDollar(data.person.retirement.investment, data.person.retirement.year) }}</b>, try adjusting your retirement plan.
              </div>
              <p>After retirement, your spending and taxes are funded from your taxable investment account until you reach <b>{{ data.noPenaltyWithdraw.age }}</b>.</p>
            </div>
            <div v-show="activeSummaryTab === 'withdraw'" class="tab-pane fade show active" role="tabpanel">
              <h6>Penalty free withdraw year <b>{{ data.noPenaltyWithdraw.year }}</b> (age <b>{{ data.noPenaltyWithdraw.age }}</b>)</h6>
              <pre>net worth:              <b>{{ displayDollar(data.noPenaltyWithdraw.roth + data.noPenaltyWithdraw.pretaxBalance + data.noPenaltyWithdraw.investment, data.noPenaltyWithdraw.year) }}</b>
taxable brokerage:      <b>{{ displayDollar(data.noPenaltyWithdraw.investment, data.noPenaltyWithdraw.year) }}</b>
Roth IRA/401k:          <b>{{ displayDollar(data.noPenaltyWithdraw.roth, data.noPenaltyWithdraw.year) }}</b>
IRA/401k:               <b>{{ displayDollar(data.noPenaltyWithdraw.pretaxBalance, data.noPenaltyWithdraw.year) }}</b></pre>
              <p>After you reach age <b>{{ data.noPenaltyWithdraw.age }}</b>, you can withdraw from pretax accounts without penalty, though ordinary income tax will apply.</p>
            </div>
            <div v-show="activeSummaryTab === 'rmd'" class="tab-pane fade show active" role="tabpanel">
              <h6>Required Minimum Distribution year <b>{{ data.rmd.year }}</b> (age <b>{{ data.rmd.age }}</b>)</h6>
              <pre>net worth:              <b>{{ displayDollar(data.rmd.roth + data.rmd.pretaxBalance + data.rmd.investment, data.rmd.year) }}</b>
taxable brokerage:      <b>{{ displayDollar(data.rmd.investment, data.rmd.year) }}</b>
Roth IRA/401k:          <b>{{ displayDollar(data.rmd.roth, data.rmd.year) }}</b>
IRA/401k:               <b>{{ displayDollar(data.rmd.pretaxBalance, data.rmd.year) }}</b></pre>
              <p>Your pretax retirement accounts will have <b>{{ displayDollar(data.rmd.pretaxBalance, data.rmd.year) }}</b> and your required minimum distribution is <b>{{ displayDollar(data.rmd.rmd, data.rmd.year) }}</b>.</p>
            </div>
            <div v-show="activeSummaryTab === 'end'" class="tab-pane fade show active" role="tabpanel">
              <h6>End of life year <b>{{ data.person.deceased.year }}</b> (age <b>{{ data.person.deceased.age }}</b>)</h6>
              <pre>net worth:              <b>{{ displayDollar(data.person.deceased.roth + data.person.deceased.pretaxBalance + data.person.deceased.investment, data.person.deceased.year) }}</b>
taxable brokerage:      <b>{{ displayDollar(data.person.deceased.investment, data.person.deceased.year) }}</b>
Roth IRA/401k:          <b>{{ displayDollar(data.person.deceased.roth, data.person.deceased.year) }}</b>
IRA/401k:               <b>{{ displayDollar(data.person.deceased.pretaxBalance, data.person.deceased.year) }}</b></pre>
            </div>
          </div>
        </div>
      </div>
    </div>
  `,
  computed: {
    currentTabComponent() {
      return this.tabComponents[this.activeTab] || this.tabComponents.age;
    },
    afterWorkPlanLink() {
      return getAfterWorkPlanLink(this.data);
    },
    containerClass() {
      return this.activeTab === "yearly" ? "col-12" : "col-5";
    },
    appVm() {
      return this;
    },
    actions() {
      return {
        calculate: (...args) => this.calculate(...args),
        recalculate: (...args) => this.recalculate(...args),
        saveState: (...args) => this.saveState(...args),
        toDollar: (...args) => this.toDollar(...args),
        toPercent: (...args) => this.toPercent(...args),
        getTaxBracketsForYear: (year) => this.getTaxBracketsForYear(year),
        calculateOrdinaryIncomeTaxForYear: (income, year) =>
          this.calculateOrdinaryIncomeTaxForYear(income, year),
      };
    },
  },
  watch: {
    showTodaysDollars(value) {
      localStorage.setItem("showTodaysDollars", String(value));
      updateChart(
        this.data.yearlyData,
        this.data.inflation,
        this.showTodaysDollars,
      );
    },
  },
  methods: {
    displayDollar(amount, year) {
      const displayedAmount = this.showTodaysDollars
        ? convertToTodaysDollars(amount, year, this.data.inflation)
        : amount;
      return this.toDollar(displayedAmount);
    },
    selectTab(tabId) {
      this.activeTab = tabId;
      localStorage.setItem("activeTab", tabId);
    },
    resetData() {
      localStorage.clear();
      window.location.reload();
    },
    exportUserData() {
      const contents = JSON.stringify(serializeUserData(this.data), null, 2);
      const downloadUrl = URL.createObjectURL(
        new Blob([contents], { type: "application/json" }),
      );
      const link = document.createElement("a");
      link.href = downloadUrl;
      link.download = "retirement-plan.json";
      link.click();
      URL.revokeObjectURL(downloadUrl);
      this.shareStatus = "JSON exported.";
    },
    async copyShareUrl() {
      const url = new URL(window.location.href);
      url.search = "";
      url.hash = "";
      url.searchParams.set(
        "data",
        encodeUserDataForUrl(serializeUserData(this.data)),
      );

      try {
        await navigator.clipboard.writeText(url.toString());
        this.shareStatus = "Share URL copied.";
      } catch {
        window.prompt("Copy this share URL", url.toString());
      }
    },
    calculate() {
      const selfEmployerMatch = calculateEmployerMatchAllocation(
        this.data.contrib.employeePercent,
        this.data.contrib.roth401kPercent,
        this.data.contrib.employerPercent,
        this.data.contrib.employerMatchUpTo,
      );
      this.data.contrib.totalPercent =
        this.data.contrib.employeePercent + selfEmployerMatch.traditional;
      this.data.contrib.rothTotalPercent =
        this.data.contrib.roth401kPercent + selfEmployerMatch.roth;
      const spouseEmployerMatch = calculateEmployerMatchAllocation(
        this.data.contrib.spouse.employeePercent,
        this.data.contrib.spouse.roth401kPercent,
        this.data.contrib.spouse.employerPercent,
        this.data.contrib.spouse.employerMatchUpTo,
      );
      this.data.contrib.spouse.totalPercent =
        this.data.contrib.spouse.employeePercent +
        spouseEmployerMatch.traditional;
      this.data.contrib.spouse.rothTotalPercent =
        this.data.contrib.spouse.roth401kPercent + spouseEmployerMatch.roth;

      this.calculateYearly();
      this.saveState();

      this.data.rmd = this.mergeYearlyDataByAge(this.data.rmd);
      this.data.person.retirement = this.mergeYearlyDataByAge(
        this.data.person.retirement,
      );
      this.data.rothConversion = this.mergeYearlyDataByAge(
        this.data.rothConversion,
      );
      this.data.rothConversion2 = this.mergeYearlyDataByAge(
        this.data.rothConversion2,
      );
      this.data.person.deceased = this.mergeYearlyDataByAge(
        this.data.person.deceased,
      );
      this.data.noPenaltyWithdraw = this.mergeYearlyDataByAge(
        this.data.noPenaltyWithdraw,
      );
      this.data.medicare = this.mergeYearlyDataByAge(this.data.medicare);

      window.setTimeout(
        () =>
          updateChart(
            this.data.yearlyData,
            this.data.inflation,
            this.showTodaysDollars,
          ),
        200,
      );
    },
    recalculate() {
      estimateMedicarePremiumsForAllYears(this);
      this.calculate();
    },
    saveState() {
      localStorage.setItem(
        "data",
        JSON.stringify(serializeLocalStorageData(this.data)),
      );
    },
    mergeYearlyDataByAge(originalData) {
      const oneYearData = this.data.yearlyData.find(
        (y) => y.age === originalData.age,
      );
      const merged = { ...originalData, ...oneYearData };
      return merged;
    },
    calculateYearly() {
      this.data.yearlyData = [];
      const yearsToCalc = this.data.person.deceased.age - this.data.person.age;
      let age = this.data.person.age;
      let year = new Date().getFullYear();
      let pretaxBalance = Math.max(this.data.person.pretaxBalance, 0);
      let priorYearEndPretaxBalance = null;
      let selfSalary = this.data.person.salary;
      const isJointFiler =
        this.data.tax.filingStatus === "marriedFilingJointly";
      let spouseSalary = isJointFiler ? this.data.person.spouse.salary : 0;
      let spouseAge = Number(this.data.person.spouse.age ?? age);
      const spouseRetirementAge = Number(
        this.data.person.spouse.retirement?.age ?? 55,
      );
      const selfRetirementAge = this.data.person.retirement.age;
      let salary = selfSalary + spouseSalary;
      let investment = this.data.person.investment;
      let roth = this.data.person.roth;
      let investmentPriorYearBalance = null;
      let investmentPriorYearCashFlow = 0;
      let investmentPriorYearWithdrawal = 0;
      let pretaxPriorYearBalance = null;
      let pretaxPriorYearContribution = 0;
      let pretaxPriorYearDistribution = 0;
      let pretaxPriorYearWithdrawal = 0;
      let rothPriorYearBalance = null;
      let rothPriorYearDistribution = 0;
      let rothPriorYearContribution = 0;
      let rothPriorYearWithdrawal = 0;
      let spending = {
        beforeRetirement: this.data.spending.beforeRetirement,
        afterRetirement: this.data.spending.afterRetirement,
      };

      for (let i = 0; i <= yearsToCalc; i++) {
        const title = getRowTitle(age, this);
        const monthsLeft = calculatePercentOfMonthsLeftInYear(year);
        const isSelfWorking = age < selfRetirementAge;
        const isSpouseWorking = isJointFiler && spouseAge < spouseRetirementAge;
        const isHouseholdWorking = isSelfWorking || isSpouseWorking;
        let spendingAmount = 0;
        const pretaxStartingBalance = pretaxBalance;
        const rothStartingBalance = roth;
        const investmentStartingBalance = investment;
        let investmentContribution = 0;
        if (age < this.data.person.retirement.age) {
          if (isSelfWorking) {
            selfSalary = calculateGain(
              i === 0,
              selfSalary,
              this.data.person.meritIncrease * monthsLeft,
            );
          } else {
            selfSalary = 0;
          }
          if (isJointFiler && isSpouseWorking) {
            spouseSalary = calculateGain(
              i === 0,
              spouseSalary,
              this.data.person.spouse.meritIncrease * monthsLeft,
            );
          } else {
            spouseSalary = 0;
          }
          salary = selfSalary + spouseSalary;
          pretaxBalance = calculateGain(
            false,
            pretaxBalance,
            this.data.annualReturn.beforeRetirement * monthsLeft,
          );
          investment = calculateGain(
            false,
            investment,
            this.data.annualReturn.beforeRetirement * monthsLeft,
          );
          roth = calculateGain(
            false,
            roth,
            this.data.annualReturn.beforeRetirement * monthsLeft,
          );
          spendingAmount = spending.beforeRetirement * monthsLeft;
        } else {
          if (isSelfWorking) {
            selfSalary = calculateGain(
              i === 0,
              selfSalary,
              this.data.person.meritIncrease * monthsLeft,
            );
          } else {
            selfSalary = 0;
          }
          if (isJointFiler && isSpouseWorking) {
            spouseSalary = calculateGain(
              i === 0,
              spouseSalary,
              this.data.person.spouse.meritIncrease * monthsLeft,
            );
          } else {
            spouseSalary = 0;
          }
          salary = selfSalary + spouseSalary;
          pretaxBalance = calculateGain(
            false,
            pretaxBalance,
            this.data.annualReturn.afterRetirement * monthsLeft,
          );
          investment = calculateGain(
            false,
            investment,
            this.data.annualReturn.afterRetirement * monthsLeft,
          );
          roth = calculateGain(
            false,
            roth,
            this.data.annualReturn.afterRetirement * monthsLeft,
          );
          spendingAmount = spending.afterRetirement * monthsLeft;
          if (age < this.data.medicare.age) {
            spendingAmount +=
              calculateInsuranceSpendingForYear(
                this.data.spending,
                this.data.inflation,
                year,
              ) * monthsLeft;
          }
        }

        const pretaxReturn = pretaxBalance - pretaxStartingBalance;
        const rothReturn = roth - rothStartingBalance;
        let additionalExpense = 0;
        let additionalExpenseFromInvestment = 0;
        for (const contribution of this.data.investmentContributions ?? []) {
          if (Number(contribution.age) === age) {
            const amount = Number(contribution.amount);
            if (Number.isFinite(amount) && amount > 0) {
              const inflatedAmount = inflateFromTodaysDollars(
                amount,
                age,
                this.data.person.age,
                this.data.inflation,
              );
              if (contribution.type === "expense") {
                additionalExpense += inflatedAmount;
              } else {
                investment += inflatedAmount;
                investmentContribution += inflatedAmount;
              }
            }
          }
        }
        additionalExpenseFromInvestment =
          age < this.data.person.retirement.age
            ? additionalExpense
            : Math.min(Math.max(investment, 0), additionalExpense);
        investment -= additionalExpenseFromInvestment;
        spendingAmount += additionalExpense;
        const investmentReturn =
          investment -
          investmentStartingBalance -
          investmentContribution +
          additionalExpenseFromInvestment;

        const k401EmployeeAnnual =
          selfSalary * (this.data.contrib.employeePercent / 100) +
          spouseSalary * (this.data.contrib.spouse.employeePercent / 100);
        const roth401kAnnual =
          selfSalary * (this.data.contrib.roth401kPercent / 100) +
          spouseSalary * (this.data.contrib.spouse.roth401kPercent / 100);
        const selfEmployerMatch = calculateEmployerMatchAllocation(
          this.data.contrib.employeePercent,
          this.data.contrib.roth401kPercent,
          this.data.contrib.employerPercent,
          this.data.contrib.employerMatchUpTo,
        );
        const spouseEmployerMatch = calculateEmployerMatchAllocation(
          this.data.contrib.spouse.employeePercent,
          this.data.contrib.spouse.roth401kPercent,
          this.data.contrib.spouse.employerPercent,
          this.data.contrib.spouse.employerMatchUpTo,
        );
        const traditionalEmployerMatchAnnual =
          (selfSalary * selfEmployerMatch.traditional +
            spouseSalary * spouseEmployerMatch.traditional) /
          100;
        const rothEmployerMatchAnnual =
          (selfSalary * selfEmployerMatch.roth +
            spouseSalary * spouseEmployerMatch.roth) /
          100;
        const k401 =
          (k401EmployeeAnnual + traditionalEmployerMatchAnnual) * monthsLeft;
        const roth401k =
          (roth401kAnnual + rothEmployerMatchAnnual) * monthsLeft;

        let taxableEarnedIncome =
          salary - k401EmployeeAnnual + rothEmployerMatchAnnual;
        let taxableOrdinaryIncome = taxableEarnedIncome;

        let rmd = 0;
        if (age >= this.data.rmd.age) {
          const divisor = this.data.rmd.lifetimeTable.find(
            (x) => x[0] === age,
          )?.[1];
          rmd = calculateRequiredMinimumDistribution(
            priorYearEndPretaxBalance ?? pretaxStartingBalance,
            divisor,
          );
        }

        let dist = 0;
        let conversionAmount = 0;
        let shouldConvert =
          pretaxBalance > 0 &&
          this.data.rothConversion.bracket > 0 &&
          age >= this.data.rothConversion.age;
        if (shouldConvert) {
          let conversionConfig = this.data.rothConversion;
          if (age >= this.data.rothConversion2.age)
            conversionConfig = this.data.rothConversion2;
          const bracket = Number(conversionConfig.bracket);
          if (bracket > 0) {
            const totalDistAllowed =
              getIncomeForBracketAndYear(this, year, bracket) -
              taxableOrdinaryIncome +
              conversionConfig.offset;
            dist = Math.min(
              Math.max(pretaxBalance - rmd, 0),
              Math.max(totalDistAllowed, 0),
            );
            conversionAmount = dist;
          }
        }
        taxableOrdinaryIncome += rmd + dist;

        const ss = calculateHouseholdSSBenefits(
          this.data.person,
          this.data.person.spouse,
          this.data.tax.filingStatus,
          this.data.inflation,
          age,
          spouseAge,
        );
        let spendingAfterSS =
          spendingAmount - additionalExpense - ss * monthsLeft;

        const fica = calculateFica(selfSalary, year, this, spouseSalary);
        const allocateWithdrawals = (cashNeeded) => {
          let remaining = Math.max(cashNeeded, 0);
          let pretaxWithdrawal = 0;
          let investmentWithdrawal = 0;
          let rothWithdrawal = 0;
          const takePretax = () => {
            const pretaxAvailable = Math.max(
              pretaxBalance + k401 - rmd - dist,
              0,
            );
            pretaxWithdrawal = Math.min(pretaxAvailable, remaining);
            remaining -= pretaxWithdrawal;
          };
          const takeInvestment = () => {
            investmentWithdrawal = Math.min(Math.max(investment, 0), remaining);
            remaining -= investmentWithdrawal;
          };
          const takeRoth = () => {
            rothWithdrawal = Math.min(Math.max(roth, 0), remaining);
            remaining -= rothWithdrawal;
          };

          if (age >= this.data.person.retirement.age) {
            if (age >= this.data.noPenaltyWithdraw.age) {
              takePretax();
              takeInvestment();
            } else {
              takeInvestment();
              takePretax();
            }
            takeRoth();
          }

          return { pretaxWithdrawal, investmentWithdrawal, rothWithdrawal };
        };
        const calculateTaxesForWithdrawals = ({
          pretaxWithdrawal,
          investmentWithdrawal,
        }) => {
          const investmentWithdrawalWithAdditionalExpense =
            investmentWithdrawal + additionalExpenseFromInvestment;
          const withdrawalTaxableIncome =
            taxableOrdinaryIncome + pretaxWithdrawal;
          const taxableSS = calculateSSToTax(
            withdrawalTaxableIncome +
              investmentWithdrawalWithAdditionalExpense / 2,
            ss,
            this,
          );
          const ordinaryIncomeTax = this.calculateOrdinaryIncomeTaxForYear(
            withdrawalTaxableIncome + taxableSS,
            year,
          );
          const capitalGainTax = calculateCapitalGainTax({
            age,
            year,
            taxableIncome: withdrawalTaxableIncome + taxableSS,
            investmentWithdrawal: investmentWithdrawalWithAdditionalExpense,
            state: this,
          });
          const niit = calculateNIIT({
            taxableIncome: withdrawalTaxableIncome + taxableSS,
            investmentWithdrawal: investmentWithdrawalWithAdditionalExpense,
            state: this,
          });
          const stateTax =
            withdrawalTaxableIncome *
            (age < this.data.person.retirement.age
              ? this.data.tax.state.beforeRetirement / 100
              : this.data.tax.state.afterRetirement / 100);
          const eligibleMedicarePeople =
            Number(age >= this.data.medicare.age) +
            (isJointFiler ? Number(spouseAge >= this.data.medicare.age) : 0);
          const lookbackMagi = getMedicareLookbackMagi(
            year,
            this.data.yearlyData,
          );
          const medicareBPremium = calculateMedicareAnnualPremium(
            lookbackMagi,
            year,
            eligibleMedicarePeople,
            this,
            monthsLeft * 12,
          );
          const magi =
            withdrawalTaxableIncome +
            taxableSS +
            investmentWithdrawalWithAdditionalExpense / 2;

          return {
            taxableSS,
            ordinaryIncomeTax,
            capitalGainTax,
            niit,
            stateTax,
            medicareBPremium,
            magi,
            tax: ordinaryIncomeTax + fica + capitalGainTax + niit + stateTax,
          };
        };

        let withdrawals = allocateWithdrawals(0);
        for (let i = 0; i < 50; i++) {
          const taxes = calculateTaxesForWithdrawals(withdrawals);
          const cashNeeded =
            taxes.tax * monthsLeft +
            spendingAfterSS +
            calculateUnfundedAdditionalExpense(
              additionalExpense,
              additionalExpenseFromInvestment,
            ) +
            taxes.medicareBPremium;
          const rmdAllocation = allocateRequiredDistribution(rmd, cashNeeded);
          const nextWithdrawals = allocateWithdrawals(
            rmdAllocation.remainingCashNeeded,
          );
          if (
            Math.abs(
              nextWithdrawals.pretaxWithdrawal - withdrawals.pretaxWithdrawal,
            ) < 0.01 &&
            Math.abs(
              nextWithdrawals.investmentWithdrawal -
                withdrawals.investmentWithdrawal,
            ) < 0.01 &&
            Math.abs(
              nextWithdrawals.rothWithdrawal - withdrawals.rothWithdrawal,
            ) < 0.01
          ) {
            withdrawals = nextWithdrawals;
            break;
          }
          withdrawals = nextWithdrawals;
        }

        const { pretaxWithdrawal, investmentWithdrawal, rothWithdrawal } =
          withdrawals;
        const {
          taxableSS,
          ordinaryIncomeTax,
          capitalGainTax,
          niit,
          stateTax,
          medicareBPremium,
          magi,
          tax,
        } = calculateTaxesForWithdrawals(withdrawals);
        const cashNeeded =
          tax * monthsLeft +
          spendingAfterSS +
          calculateUnfundedAdditionalExpense(
            additionalExpense,
            additionalExpenseFromInvestment,
          ) +
          medicareBPremium;
        const rmdAllocation = allocateRequiredDistribution(rmd, cashNeeded);
        spendingAfterSS += medicareBPremium;

        const yearly = {
          age,
          pretaxBalance,
          pretaxStartingBalance,
          pretaxReturn,
          pretaxPriorYearBalance,
          pretaxPriorYearContribution,
          pretaxPriorYearDistribution,
          pretaxPriorYearWithdrawal,
          year,
          salary,
          k401,
          roth401k,
          rmd,
          dist,
          conversionAmount,
          investment,
          investmentStartingBalance,
          investmentReturn,
          investmentContribution,
          additionalExpense,
          additionalExpenseFromInvestment,
          investmentPriorYearBalance,
          investmentPriorYearCashFlow,
          investmentPriorYearWithdrawal,
          roth,
          rothStartingBalance,
          rothReturn,
          rothPriorYearBalance,
          rothPriorYearDistribution,
          rothPriorYearContribution,
          rothPriorYearWithdrawal,
          tax,
          spending: spendingAmount,
          fica,
          ordinaryIncomeTax,
          capitalGainTax,
          niit,
          stateTax,
          title,
          ss,
          medicare: medicareBPremium,
          magi,
        };
        age++;
        year++;
        spouseAge++;
        roth = roth + conversionAmount + roth401k - rothWithdrawal;
        pretaxBalance = Math.max(
          pretaxBalance + k401 - rmd - conversionAmount - pretaxWithdrawal,
          0,
        );
        investment -= investmentWithdrawal;
        let investmentCashFlow = 0;

        if (age <= this.data.person.retirement.age) {
          investmentCashFlow = calculateCashFlowForPeriod({
            annualSalary: salary,
            annualPretaxEmployeeContribution: k401EmployeeAnnual,
            annualRothEmployeeContribution: roth401kAnnual,
            annualSpending: spending.beforeRetirement,
            annualSocialSecurity: ss,
            annualTaxes: tax,
            monthsLeft,
            additionalPeriodExpenses: medicareBPremium,
          });
        } else if (isHouseholdWorking) {
          investmentCashFlow = calculateCashFlowForPeriod({
            annualSalary: salary,
            annualPretaxEmployeeContribution: k401EmployeeAnnual,
            annualRothEmployeeContribution: roth401kAnnual,
            annualSpending: spending.afterRetirement,
            annualSocialSecurity: ss,
            annualTaxes: tax,
            monthsLeft,
            additionalPeriodExpenses: medicareBPremium,
          });
        }
        investment += calculateInvestmentYearEndChange({
          isWorking: isHouseholdWorking,
          investmentCashFlow,
          rmd,
          rmdSurplus: rmdAllocation.surplusRmd,
          cashNeeded,
        });

        yearly.yearEndPretaxBalance = pretaxBalance;
        yearly.yearEndRothBalance = roth;
        yearly.yearEndInvestmentBalance = investment;
        yearly.yearEndNetWorth = pretaxBalance + roth + investment;
        this.data.yearlyData.push(yearly);
        priorYearEndPretaxBalance = yearly.yearEndPretaxBalance;

        rothPriorYearBalance = yearly.roth;
        rothPriorYearDistribution = dist;
        rothPriorYearContribution = roth401k;
        rothPriorYearWithdrawal = rothWithdrawal;
        investmentPriorYearBalance = yearly.investment;
        investmentPriorYearCashFlow = investmentCashFlow;
        investmentPriorYearWithdrawal =
          investmentWithdrawal + additionalExpenseFromInvestment;
        pretaxPriorYearBalance = yearly.pretaxBalance;
        pretaxPriorYearContribution = k401;
        pretaxPriorYearDistribution = rmd + dist;
        pretaxPriorYearWithdrawal = pretaxWithdrawal;

        spending.beforeRetirement =
          spending.beforeRetirement * (1 + this.data.inflation / 100);
        spending.afterRetirement =
          spending.afterRetirement * (1 + this.data.inflation / 100);
      }
    },
    toDollar,
    toPercent,
    getTaxBracketsForYear(year) {
      return getTaxBracketsForYearHelper(this, year);
    },
    calculateOrdinaryIncomeTaxForYear(income, year) {
      return calculateOrdinaryIncomeTaxForYearHelper(this, income, year);
    },
  },
  beforeMount() {
    try {
      this.calculate();
    } catch (ex) {
      console.error(ex);
    }
  },
});

app.config.globalProperties.window = window;
const appVm = app.mount("#app");

window.resetDivTab = function resetDivTab() {
  const divTabs = document.getElementById("divtabs");
  if (divTabs) divTabs.className = "col-6";
};
window.setDivTabClass = function setDivTabClass(cla) {
  const divTabs = document.getElementById("divtabs");
  if (divTabs) divTabs.className = cla;
};
window.updateChart = () =>
  updateChart(
    appVm.data.yearlyData,
    appVm.data.inflation,
    appVm.showTodaysDollars,
  );
