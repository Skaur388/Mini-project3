// assignmentManager.js

class Assignment {
  constructor(assignmentName, status = "released") {
    this.assignmentName = assignmentName;
    this.status = status;
    this._grade = null; // "private" by convention
  }

  setGrade(grade) {
    this._grade = grade;
    // pass if strictly over 50 (as specified)
    this.status = grade > 50 ? "pass" : "fail";
  }

  hasGrade() {
    return this._grade !== null;
  }

  getGrade() {
    return this._grade;
  }
}

class Observer {
  notify(studentName, assignmentName, status) {
    if (status === "released") {
      console.log(`Observer → ${studentName}, ${assignmentName} has been released.`);
    } else if (status === "working") {
      console.log(`Observer → ${studentName} is working on ${assignmentName}.`);
    } else if (status === "submitted") {
      console.log(`Observer → ${studentName} has submitted ${assignmentName}.`);
    } else if (status === "pass") {
      console.log(`Observer → ${studentName} has passed ${assignmentName}`);
    } else if (status === "fail") {
      console.log(`Observer → ${studentName} has failed ${assignmentName}`);
    } else if (status === "final reminder") {
      console.log(`Observer → ${studentName}, ${assignmentName} final reminder.`);
    } else {
      console.log(
        `Observer → ${studentName}, ${assignmentName} status updated to ${status}.`
      );
    }
  }
}

class Student {
  constructor(fullName, email, observer) {
    this.fullName = fullName;
    this.email = email;
    this.assignmentStatuses = []; // array of Assignment objects
    this.overallGrade = 0;
    this._observer = observer || null;
    this._workingTimers = {}; // assignmentName -> timeout id
  }

  setFullName(name) {
    this.fullName = name;
  }

  setEmail(email) {
    this.email = email;
  }

  _findAssignment(name) {
    return this.assignmentStatuses.find(a => a.assignmentName === name);
  }

  _notify(assignmentName) {
    if (!this._observer) return;
    const assignment = this._findAssignment(assignmentName);
    if (!assignment) return;
    this._observer.notify(this.fullName, assignmentName, assignment.status);
  }

  // create/update status without grading
  _setStatus(assignmentName, status) {
    let assignment = this._findAssignment(assignmentName);
    if (!assignment) {
      assignment = new Assignment(assignmentName, status);
      this.assignmentStatuses.push(assignment);
    } else {
      assignment.status = status;
    }
    this._notify(assignmentName);
    return assignment;
  }

  // name, optional grade
  updateAssignmentStatus(assignmentName, grade) {
    let assignment = this._findAssignment(assignmentName);

    if (!assignment) {
      // if it doesn't exist, add with status "released"
      assignment = new Assignment(assignmentName, "released");
      this.assignmentStatuses.push(assignment);
      this._notify(assignmentName);
    } else if (typeof grade === "number") {
      assignment.setGrade(grade);
      this.overallGrade = this.getGrade();
      this._notify(assignmentName);
    }
  }

  getAssignmentStatus(assignmentName) {
    const assignment = this._findAssignment(assignmentName);

    if (!assignment) {
      return "Hasn't been assigned";
    }

    if (assignment.status === "pass") return "Pass";
    if (assignment.status === "fail") return "Fail";

    // other statuses: released, working, submitted, final reminder, etc.
    return assignment.status;
  }

  getGrade() {
    const graded = this.assignmentStatuses.filter(a => a.hasGrade());
    if (graded.length === 0) {
      this.overallGrade = 0;
      return 0;
    }
    const total = graded.reduce((sum, a) => sum + a.getGrade(), 0);
    const avg = total / graded.length;
    this.overallGrade = avg;
    return avg;
  }

  startWorking(assignmentName) {
    const assignment = this._setStatus(assignmentName, "working");

    // clear any old timer for this assignment
    if (this._workingTimers[assignmentName]) {
      clearTimeout(this._workingTimers[assignmentName]);
    }

    const id = setTimeout(() => {
      const current = this._findAssignment(assignmentName);
      if (!current) return;

      // don't resubmit if already submitted/graded
      if (
        current.status === "submitted" ||
        current.status === "pass" ||
        current.status === "fail"
      ) {
        return;
      }

      this.submitAssignment(assignmentName);
    }, 500);

    this._workingTimers[assignmentName] = id;
    return assignment;
  }

  submitAssignment(assignmentName) {
    // stop any pending "working" timer
    if (this._workingTimers[assignmentName]) {
      clearTimeout(this._workingTimers[assignmentName]);
      delete this._workingTimers[assignmentName];
    }

    const assignment = this._setStatus(assignmentName, "submitted");

    setTimeout(() => {
      // already graded? just leave it
      if (assignment.hasGrade()) return;

      const grade = Math.floor(Math.random() * 101); // 0–100
      assignment.setGrade(grade);
      this.overallGrade = this.getGrade();
      this._notify(assignmentName); // now pass/fail
    }, 500);
  }
}

class ClassList {
  constructor(observer) {
    this.students = [];
    this._observer = observer;
  }

  addStudent(student) {
    this.students.push(student);
    console.log(`${student.fullName} has been added to the classlist.`);
  }

  removeStudent(studentOrName) {
    const name =
      typeof studentOrName === "string"
        ? studentOrName
        : studentOrName.fullName;

    this.students = this.students.filter(s => s.fullName !== name);
  }

  findStudentByName(fullName) {
    return this.students.find(s => s.fullName === fullName) || null;
  }

  findOutstandingAssignments(assignmentName) {
    const result = [];

    const isOutstanding = assignment => {
      return (
        assignment.status === "released" ||
        assignment.status === "working" ||
        assignment.status === "final reminder"
      );
    };

    if (assignmentName) {
      this.students.forEach(student => {
        const assignment = student.assignmentStatuses.find(
          a => a.assignmentName === assignmentName
        );

        if (!assignment) {
          // never got it: still considered outstanding
          result.push(student.fullName);
        } else if (isOutstanding(assignment)) {
          result.push(student.fullName);
        }
      });
    } else {
      // no specific name: any assignment that isn't submitted/graded yet
      this.students.forEach(student => {
        const hasOutstanding = student.assignmentStatuses.some(isOutstanding);
        if (hasOutstanding) {
          result.push(student.fullName);
        }
      });
    }

    return result;
  }

  // release assignments to all students "in parallel"
  releaseAssignmentsParallel(assignmentNames) {
    const tasks = [];

    assignmentNames.forEach(name => {
      this.students.forEach(student => {
        const p = new Promise(resolve => {
          setTimeout(() => {
            student.updateAssignmentStatus(name);
            resolve();
          }, 0);
        });
        tasks.push(p);
      });
    });

    return Promise.all(tasks);
  }

  sendReminder(assignmentName) {
    const toRemind = this.findOutstandingAssignments(assignmentName);

    this.students.forEach(student => {
      if (!toRemind.includes(student.fullName)) return;

      // final reminder triggers observer
      student._setStatus(assignmentName, "final reminder");

      // and forces submission even if they were still working / not started
      student.submitAssignment(assignmentName);
    });
  }
}

if (typeof module !== "undefined") {
  module.exports = { Assignment, Student, Observer, ClassList };
}


// This will simulate the example similar to given in the assignment.

const observer = new Observer();
const classList = new ClassList(observer);

const s1 = new Student("Alice Smith", "alice@example.com", observer);
const s2 = new Student("Bob Jones", "bob@example.com", observer);

classList.addStudent(s1);
classList.addStudent(s2);

// Release assignments in parallel, then start working, then send reminder for A1
classList.releaseAssignmentsParallel(["A1", "A2"]).then(() => {
  s1.startWorking("A1");
  s2.startWorking("A2");

  // Send reminder for A1 after 200ms
  setTimeout(() => {
    classList.sendReminder("A1");
  }, 200);
});

